import { ethers } from 'ethers';
import { Move } from '@/types/gemeState';

export function generateSecureSalt(): string {
  const randomBytes = ethers.randomBytes(32);
  return ethers.hexlify(randomBytes);
}

export function generateCommitment(move: Move, salt: string): string {
  const saltBigInt = BigInt(salt);
  return ethers.solidityPackedKeccak256(
    ['uint8', 'uint256'],
    [move, saltBigInt]
  );
}

export function verifyCommitment(
  move: Move,
  salt: string,
  commitment: string
): boolean {
  const expectedCommitment = generateCommitment(move, salt);
  return expectedCommitment === commitment;
}

export function getMoveName(move: Move): string {
  const moveNames = {
    [Move.Null]: 'None',
    [Move.Rock]: 'Rock',
    [Move.Paper]: 'Paper',
    [Move.Scissors]: 'Scissors',
    [Move.Spock]: 'Spock',
    [Move.Lizard]: 'Lizard',
  };
  return moveNames[move] || 'Unknown';
}

export function doesMoveWin(move1: Move, move2: Move): boolean {
  if (move1 === move2) return false;
  if (move1 === Move.Null) return false;

  const move1Num = Number(move1);
  const move2Num = Number(move2);

  if (move1Num % 2 === move2Num % 2) {
    return move1Num < move2Num;
  } else {
    return move1Num > move2Num;
  }
}

export function getGameResult(
  move1: Move,
  move2: Move
): 'player1_wins' | 'player2_wins' | 'tie' {
  if (move1 === move2) return 'tie';
  if (doesMoveWin(move1, move2)) return 'player1_wins';
  return 'player2_wins';
}

export async function getWeb3Provider() {
  if (typeof window !== 'undefined' && window.ethereum) {
    const provider = new ethers.BrowserProvider(window.ethereum);
    return provider;
  }
  throw new Error('MetaMask not found');
}

export async function requestAccounts() {
  if (typeof window !== 'undefined' && window.ethereum) {
    const accounts = await window.ethereum.request({
      method: 'eth_requestAccounts',
    });
    return accounts;
  }
  throw new Error('MetaMask not found');
}

export async function checkSepoliaNetwork(
  provider: ethers.BrowserProvider
): Promise<boolean> {
  const network = await provider.getNetwork();
  return network.chainId === BigInt(11155111);
}
