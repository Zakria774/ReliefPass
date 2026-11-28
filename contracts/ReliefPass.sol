// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;

contract ReliefPass {
    address public immutable admin;
    bool private paying;

    struct Organization { address wallet; string name; bool active; }
    struct Merchant { address wallet; string name; uint8 categories; }
    struct Household { bytes32 id; address wallet; }
    struct Round { string name; uint64 start; uint64 end; }
    struct Campaign {
        address owner;
        string name;
        uint256 available;
        uint256 reserved;
        uint256 paid;
    }
    struct Voucher {
        uint256 campaignId;
        bytes32 householdId;
        uint256 roundId;
        uint8 category;
        uint256 amount;
        uint64 expiresAt;
        uint8 status; // 0 active, 1 redeemed, 2 reclaimed
        address merchant;
    }

    Organization[] public organizations;
    Merchant[] public merchants;
    Household[] public households;
    Round[] public rounds;
    Campaign[] public campaigns;
    Voucher[] public vouchers;
    mapping(address => bool) public isOrganization;
    mapping(address => uint8) public merchantCategories;
    mapping(bytes32 => address) public householdWallet;
    mapping(address => bytes32) public walletHousehold;
    mapping(bytes32 => uint256) public allocation; // voucher ID + 1; zero means no allocation
    mapping(address => uint256) private orgIndex;
    mapping(address => uint256) private merchantIndex;

    event OrganizationSet(address indexed wallet, string name, bool active);
    event MerchantSet(address indexed wallet, string name, uint8 categories);
    event HouseholdRegistered(bytes32 indexed householdId, address indexed wallet);
    event RoundCreated(uint256 indexed roundId, string name, uint64 start, uint64 end);
    event CampaignCreated(uint256 indexed campaignId, address indexed owner, string name);
    event Funded(uint256 indexed campaignId, address indexed donor, uint256 amount);
    event VoucherIssued(uint256 indexed voucherId, bytes32 indexed householdId, uint256 campaignId, uint256 roundId, uint8 category, uint256 amount);
    event Redeemed(uint256 indexed voucherId, address indexed merchant, uint256 amount);
    event Reclaimed(uint256 indexed voucherId, uint256 indexed campaignId, uint256 amount);
    event Withdrawn(uint256 indexed campaignId, uint256 amount);

    modifier onlyAdmin() { require(msg.sender == admin, "Registrar only"); _; }
    modifier nonReentrant() {
        require(!paying, "Payment in progress");
        paying = true;
        _;
        paying = false;
    }

    constructor() { admin = msg.sender; }

    function setOrganization(address wallet, string calldata name, bool active) external onlyAdmin {
        require(wallet != address(0) && bytes(name).length > 0 && bytes(name).length <= 80, "Invalid organization");
        if (orgIndex[wallet] == 0) {
            organizations.push(Organization(wallet, name, active));
            orgIndex[wallet] = organizations.length;
        } else {
            organizations[orgIndex[wallet] - 1] = Organization(wallet, name, active);
        }
        isOrganization[wallet] = active;
        emit OrganizationSet(wallet, name, active);
    }

    function setMerchant(address wallet, string calldata name, uint8 categories) external onlyAdmin {
        require(wallet != address(0) && bytes(name).length > 0 && bytes(name).length <= 80, "Invalid merchant");
        require(categories <= 7, "Invalid categories");
        if (merchantIndex[wallet] == 0) {
            merchants.push(Merchant(wallet, name, categories));
            merchantIndex[wallet] = merchants.length;
        } else {
            merchants[merchantIndex[wallet] - 1] = Merchant(wallet, name, categories);
        }
        merchantCategories[wallet] = categories;
        emit MerchantSet(wallet, name, categories);
    }

    function registerHousehold(bytes32 id, address wallet) external onlyAdmin {
        require(id != bytes32(0) && wallet != address(0), "Invalid household");
        require(householdWallet[id] == address(0) && walletHousehold[wallet] == bytes32(0), "Already registered");
        householdWallet[id] = wallet;
        walletHousehold[wallet] = id;
        households.push(Household(id, wallet));
        emit HouseholdRegistered(id, wallet);
    }

    function createRound(string calldata name, uint64 start, uint64 end) external onlyAdmin {
        require(bytes(name).length > 0 && bytes(name).length <= 80, "Invalid round name");
        require(end > start && end > block.timestamp, "Invalid round dates");
        // One canonical period at a time, shared by every organization.
        if (rounds.length > 0) require(start >= rounds[rounds.length - 1].end, "Rounds cannot overlap");
        rounds.push(Round(name, start, end));
        emit RoundCreated(rounds.length - 1, name, start, end);
    }

    function createCampaign(string calldata name) external payable {
        require(isOrganization[msg.sender], "Approved organization only");
        require(bytes(name).length > 0 && bytes(name).length <= 80, "Invalid campaign name");
        campaigns.push(Campaign(msg.sender, name, msg.value, 0, 0));
        emit CampaignCreated(campaigns.length - 1, msg.sender, name);
        if (msg.value > 0) emit Funded(campaigns.length - 1, msg.sender, msg.value);
    }

    function fundCampaign(uint256 id) external payable {
        require(id < campaigns.length && msg.value > 0, "Invalid funding");
        campaigns[id].available += msg.value;
        emit Funded(id, msg.sender, msg.value);
    }

    function allocationKey(bytes32 householdId, uint256 roundId, uint8 category) public pure returns (bytes32) {
        return keccak256(abi.encode(householdId, roundId, category));
    }

    function issueVoucher(uint256 campaignId, bytes32 householdId, uint256 roundId, uint8 category, uint256 amount, uint64 expiresAt) external {
        require(campaignId < campaigns.length && roundId < rounds.length, "Unknown campaign or round");
        Campaign storage campaign = campaigns[campaignId];
        Round storage period = rounds[roundId];
        require(campaign.owner == msg.sender && isOrganization[msg.sender], "Campaign organization only");
        require(householdWallet[householdId] != address(0), "Unknown household");
        require(category < 3, "Invalid category");
        require(block.timestamp >= period.start && block.timestamp < period.end, "Round not active");
        require(expiresAt > block.timestamp && expiresAt <= period.end, "Invalid voucher expiry");
        require(amount > 0 && amount <= campaign.available, "Insufficient campaign funds");
        bytes32 key = allocationKey(householdId, roundId, category);
        require(allocation[key] == 0, "Aid already allocated for this category and period");
        campaign.available -= amount;
        campaign.reserved += amount;
        vouchers.push(Voucher(campaignId, householdId, roundId, category, amount, expiresAt, 0, address(0)));
        allocation[key] = vouchers.length;
        emit VoucherIssued(vouchers.length - 1, householdId, campaignId, roundId, category, amount);
    }

    function redeemVoucher(uint256 id, address payable merchant) external nonReentrant {
        require(id < vouchers.length, "Unknown voucher");
        Voucher storage voucher = vouchers[id];
        require(msg.sender == householdWallet[voucher.householdId], "Household wallet only");
        require(voucher.status == 0, "Voucher is no longer active");
        require(block.timestamp < voucher.expiresAt, "Voucher expired");
        require(merchantCategories[merchant] & uint8(1 << voucher.category) != 0, "Merchant not approved for category");
        voucher.status = 1;
        voucher.merchant = merchant;
        Campaign storage campaign = campaigns[voucher.campaignId];
        campaign.reserved -= voucher.amount;
        campaign.paid += voucher.amount;
        // Keep the allocation occupied after redemption: another organization cannot issue it again.
        (bool sent,) = merchant.call{value: voucher.amount}("");
        require(sent, "Merchant payment failed");
        emit Redeemed(id, merchant, voucher.amount);
    }

    function reclaimExpired(uint256 id) external {
        require(id < vouchers.length, "Unknown voucher");
        Voucher storage voucher = vouchers[id];
        require(voucher.status == 0 && block.timestamp >= voucher.expiresAt, "Voucher must be active and expired");
        voucher.status = 2;
        Campaign storage campaign = campaigns[voucher.campaignId];
        campaign.reserved -= voucher.amount;
        campaign.available += voucher.amount;
        delete allocation[allocationKey(voucher.householdId, voucher.roundId, voucher.category)];
        emit Reclaimed(id, voucher.campaignId, voucher.amount);
    }

    function withdrawAvailable(uint256 id, uint256 amount) external nonReentrant {
        require(id < campaigns.length, "Unknown campaign");
        Campaign storage campaign = campaigns[id];
        require(campaign.owner == msg.sender, "Campaign organization only");
        require(amount > 0 && amount <= campaign.available, "Insufficient available funds");
        campaign.available -= amount;
        (bool sent,) = payable(msg.sender).call{value: amount}("");
        require(sent, "Withdrawal failed");
        emit Withdrawn(id, amount);
    }

    function counts() external view returns (uint256, uint256, uint256, uint256, uint256, uint256) {
        return (organizations.length, merchants.length, households.length, rounds.length, campaigns.length, vouchers.length);
    }
}
