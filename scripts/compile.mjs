import fs from 'node:fs';
import solc from 'solc';

const source = fs.readFileSync(new URL('../contracts/ReliefPass.sol', import.meta.url), 'utf8');
const input = {
  language: 'Solidity',
  sources: { 'ReliefPass.sol': { content: source } },
  settings: {
    optimizer: { enabled: true, runs: 200 },
    evmVersion: 'shanghai',
    outputSelection: { '*': { '*': ['abi', 'evm.bytecode.object'] } }
  }
};
const output = JSON.parse(solc.compile(JSON.stringify(input)));
for (const error of output.errors || []) console.log(error.formattedMessage);
if (output.errors?.some(error => error.severity === 'error')) process.exit(1);
const contract = output.contracts['ReliefPass.sol'].ReliefPass;
fs.writeFileSync(new URL('../src/contract.json', import.meta.url), JSON.stringify({
  abi: contract.abi,
  bytecode: '0x' + contract.evm.bytecode.object,
  compiler: solc.version()
}, null, 2));
console.log('ReliefPass compiled. ABI and deployment bytecode saved to src/contract.json');
