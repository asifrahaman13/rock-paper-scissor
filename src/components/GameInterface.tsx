'use client';

declare global {
  interface Window {
    ethereum?: any;
  }
}

import { useState, useEffect } from 'react';
import { ethers } from 'ethers';
import {
  generateSecureSalt,
  generateCommitment,
  verifyCommitment,
  getMoveName,
  getGameResult,
  getWeb3Provider,
  requestAccounts,
} from '@/lib/web3';
import { RPS_ABI, RPS_BYTECODE } from '@/constants/contstants';
import { Move, GameState } from '@/types/gemeState';

interface GameData {
  contractAddress: string;
  j1: string;
  j2: string;
  stake: string;
  c1Hash: string;
  c2: Move;
  gameState: GameState;
  isPlayer1: boolean;
  isPlayer2: boolean;
}

export default function GameInterface() {
  const [provider, setProvider] = useState<ethers.BrowserProvider | null>(null);
  const [account, setAccount] = useState<string>('');
  const [isConnected, setIsConnected] = useState(false);
  const [gameData, setGameData] = useState<GameData | null>(null);
  const [selectedMove, setSelectedMove] = useState<Move>(Move.Null);
  const [salt, setSalt] = useState<string>('');
  const [commitment, setCommitment] = useState<string>('');
  const [stakeAmount, setStakeAmount] = useState<string>('0.01');
  const [opponentAddress, setOpponentAddress] = useState<string>('');
  const [contractAddress, setContractAddress] = useState<string>('');
  const [gameStatus, setGameStatus] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>('');
  const [currentView, setCurrentView] = useState<'home' | 'game'>('home');
  const [gameMode, setGameMode] = useState<'create' | 'join'>('create');
  
  const [createMove, setCreateMove] = useState<Move>(Move.Null);
  const [createOpponentAddress, setCreateOpponentAddress] = useState<string>('');
  const [createStakeAmount, setCreateStakeAmount] = useState<string>('0.01');
  
  const [joinMove, setJoinMove] = useState<Move>(Move.Null);
  const [joinContractAddress, setJoinContractAddress] = useState<string>('');
  const [joinStakeAmount, setJoinStakeAmount] = useState<string>('0.01');

  useEffect(() => {
    initializeWeb3();
  }, []);

  const initializeWeb3 = async () => {
    try {
      if (typeof window !== 'undefined' && window.ethereum) {
        const web3Provider = await getWeb3Provider();
        setProvider(web3Provider);

        const accounts = await web3Provider.listAccounts();
        if (accounts.length > 0) {
          setAccount(accounts[0].address);
          setIsConnected(true);
        }
      }
    } catch (err: unknown) {
      console.log('MetaMask not available:', err);
    }
  };

  const connectWallet = async () => {
    try {
      setLoading(true);
      setError('');

      const accounts = await requestAccounts();
      if (accounts.length > 0) {
        const web3Provider = await getWeb3Provider();
        setProvider(web3Provider);
        setAccount(accounts[0]);
        setIsConnected(true);
      }
    } catch (err: unknown) {
      setError('Failed to connect wallet: ' + err);
    } finally {
      setLoading(false);
    }
  };

  const createGame = async () => {
    if (!provider || !createMove || !createOpponentAddress || !createStakeAmount) {
      setError('Please fill in all fields');
      return;
    }

    try {
      setLoading(true);
      setError('');

      const newSalt = generateSecureSalt();
      setSalt(newSalt);

      const newCommitment = generateCommitment(createMove, newSalt);
      setCommitment(newCommitment);

      const signer = await provider.getSigner();
      const stakeWei = ethers.parseEther(createStakeAmount);

      const RPSFactory = new ethers.ContractFactory(
        RPS_ABI,
        RPS_BYTECODE,
        signer
      );

      const contract = await RPSFactory.deploy(newCommitment, createOpponentAddress, {
        value: stakeWei,
      });

      await contract.waitForDeployment();
      const contractAddress = await contract.getAddress();

      setGameStatus(
        `Game created! Contract deployed at: ${contractAddress}. IMPORTANT: Save your salt: ${newSalt}`
      );
      setCurrentView('game');

      setGameData({
        contractAddress: contractAddress,
        j1: account,
        j2: createOpponentAddress,
        stake: createStakeAmount,
        c1Hash: newCommitment,
        c2: Move.Null,
        gameState: GameState.WAITING_FOR_PLAYER2,
        isPlayer1: true,
        isPlayer2: false,
      });
    } catch (err: unknown) {
      setError('Failed to create game: ' + err);
    } finally {
      setLoading(false);
    }
  };

  const joinGame = async () => {
    if (!provider || !joinMove || !joinStakeAmount || !joinContractAddress) {
      setError(
        'Please fill in contract address, select a move and stake amount'
      );
      return;
    }

    try {
      setLoading(true);
      setError('');

      const signer = await provider.getSigner();
      const stakeWei = ethers.parseEther(joinStakeAmount);

      const RPSContract = new ethers.Contract(joinContractAddress, RPS_ABI, signer);

      const tx = await RPSContract.play(joinMove, {
        value: stakeWei,
      });

      await tx.wait();

      setGameStatus('Move submitted! Waiting for Player 1 to reveal.');
      setCurrentView('game');

      setGameData({
        contractAddress: joinContractAddress,
        j1: await RPSContract.j1(),
        j2: account,
        stake: joinStakeAmount,
        c1Hash: await RPSContract.c1Hash(),
        c2: joinMove,
        gameState: GameState.WAITING_FOR_PLAYER1_REVEAL,
        isPlayer1: false,
        isPlayer2: true,
      });
    } catch (err: any) {
      setError('Failed to join game: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const revealMove = async () => {
    if (!provider || !salt || !selectedMove || !gameData) {
      setError('Missing salt, move, or game data');
      return;
    }

    try {
      setLoading(true);
      setError('');

      if (!verifyCommitment(selectedMove, salt, gameData.c1Hash)) {
        setError('Invalid commitment - check your move and salt');
        return;
      }

      const signer = await provider.getSigner();
      const RPSContract = new ethers.Contract(
        gameData.contractAddress,
        RPS_ABI,
        signer
      );

      const tx = await RPSContract.solve(selectedMove, salt);

      const player1Move = selectedMove;
      const player2Move = gameData.c2;
      const result = getGameResult(player1Move, player2Move);

      let resultMessage = '';
      if (result === 'player1_wins') {
        resultMessage = `🎉 You won! You received ${(parseFloat(gameData.stake) * 2).toFixed(6)} ETH`;
      } else if (result === 'player2_wins') {
        resultMessage = `😞 Player 2 won! They received ${(parseFloat(gameData.stake) * 2).toFixed(6)} ETH`;
      } else {
        resultMessage = `🤝 It's a tie! Both players received ${gameData.stake} ETH back`;
      }

      setGameStatus(`Move revealed! ${resultMessage}`);

      setGameData({
        ...gameData,
        gameState: GameState.COMPLETED,
      });
    } catch (err: any) {
      setError('Failed to reveal move: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const loadGameState = async () => {
    if (!provider || !joinContractAddress) {
      setError('Please enter contract address');
      return;
    }

    try {
      setLoading(true);
      setError('');

      const signer = await provider.getSigner();
      const RPSContract = new ethers.Contract(joinContractAddress, RPS_ABI, signer);

      const j1 = await RPSContract.j1();
      const j2 = await RPSContract.j2();
      const stake = await RPSContract.stake();
      const c1Hash = await RPSContract.c1Hash();
      const c2 = await RPSContract.c2();

      const stakeEth = ethers.formatEther(stake);
      const isPlayer1 = account.toLowerCase() === j1.toLowerCase();
      const isPlayer2 = account.toLowerCase() === j2.toLowerCase();

      let gameState: GameState;
      if (c2 === 0) {
        gameState = GameState.WAITING_FOR_PLAYER2;
      } else {
        gameState = GameState.WAITING_FOR_PLAYER1_REVEAL;
      }

      setGameData({
        contractAddress: joinContractAddress,
        j1: j1,
        j2: j2,
        stake: stakeEth,
        c1Hash: c1Hash,
        c2: c2,
        gameState: gameState,
        isPlayer1: isPlayer1,
        isPlayer2: isPlayer2,
      });

      setGameStatus('Game state loaded successfully!');
      setCurrentView('game');
    } catch (err: any) {
      setError('Failed to load game state: ' + err.message);
    } finally {
      setLoading(false);
    }
  };


  const claimTimeout = async () => {
    if (!provider || !gameData) {
      setError('Missing provider or game data');
      return;
    }

    try {
      setLoading(true);
      setError('');

      const signer = await provider.getSigner();
      const RPSContract = new ethers.Contract(
        gameData.contractAddress,
        RPS_ABI,
        signer
      );

      // First, let's check the contract state and timeout
      const lastAction = await RPSContract.lastAction();
      const timeout = await RPSContract.TIMEOUT();
      const currentTime = Math.floor(Date.now() / 1000);
      const timeElapsed = currentTime - Number(lastAction);
      const timeRemaining = Number(timeout) - timeElapsed;

      console.log('Timeout Debug Info:', {
        lastAction: Number(lastAction),
        timeout: Number(timeout),
        currentTime,
        timeElapsed,
        timeRemaining,
        gameState: gameData.gameState,
        isPlayer1: gameData.isPlayer1,
        isPlayer2: gameData.isPlayer2
      });

      // Check if timeout has actually expired
      if (timeRemaining > 0) {
        setError(`Timeout not yet expired. ${timeRemaining} seconds remaining.`);
        return;
      }

      let tx;
      if (gameData.gameState === GameState.WAITING_FOR_PLAYER2) {
        // Only Player 1 can claim j2Timeout
        if (!gameData.isPlayer1) {
          setError('Only Player 1 can claim Player 2 timeout');
          return;
        }
        tx = await RPSContract.j2Timeout();
        setGameStatus('Player 2 timeout claimed! You recovered your funds.');
      } else if (gameData.gameState === GameState.WAITING_FOR_PLAYER1_REVEAL) {
        // Only Player 2 can claim j1Timeout
        if (!gameData.isPlayer2) {
          setError('Only Player 2 can claim Player 1 timeout');
          return;
        }
        tx = await RPSContract.j1Timeout();
        setGameStatus('Player 1 timeout claimed! You won the game.');
      } else {
        setError('Invalid game state for timeout claim');
        return;
      }

      await tx.wait();

      setGameData({
        ...gameData,
        gameState: GameState.TIMEOUT,
      });
    } catch (err: any) {
      console.error('Timeout claim error:', err);
      setError(`Failed to claim timeout: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const renderMoveButtons = () => {
    const moves = [
      Move.Rock,
      Move.Paper,
      Move.Scissors,
      Move.Spock,
      Move.Lizard,
    ];

    return (
      <div className='grid grid-cols-3 gap-2 mb-4'>
        {moves.map(move => (
          <button
            key={move}
            onClick={() => setSelectedMove(move)}
            className={`p-3 border rounded ${
              selectedMove === move
                ? 'bg-blue-500 text-white'
                : 'bg-gray-100 hover:bg-gray-200'
            }`}
          >
            {getMoveName(move)}
          </button>
        ))}
      </div>
    );
  };

  const renderGameInterface = () => {
    if (!gameData) {
      return (
        <div className='space-y-6'>
          <div className='space-y-4'>
            <h2 className='text-xl font-bold'>Create New Game</h2>

            <div>
              <label className='block text-sm font-medium mb-2'>
                Opponent Address:
              </label>
              <input
                type='text'
                value={opponentAddress}
                onChange={e => setOpponentAddress(e.target.value)}
                className='w-full p-2 border rounded'
                placeholder='0x...'
              />
            </div>

            <div>
              <label className='block text-sm font-medium mb-2'>
                Stake Amount (ETH):
              </label>
              <input
                type='number'
                step='0.001'
                value={stakeAmount}
                onChange={e => setStakeAmount(e.target.value)}
                className='w-full p-2 border rounded'
              />
            </div>

            <div>
              <label className='block text-sm font-medium mb-2'>
                Select Your Move:
              </label>
              {renderMoveButtons()}
            </div>

            <button
              onClick={createGame}
              disabled={loading || !selectedMove || !opponentAddress}
              className='w-full bg-green-500 text-white p-3 rounded disabled:bg-gray-300'
            >
              {loading ? 'Creating...' : 'Create Game'}
            </button>
          </div>

          <div className='border-t pt-6'>
            <h2 className='text-xl font-bold mb-4'>Join Existing Game</h2>

            <div>
              <label className='block text-sm font-medium mb-2'>
                Contract Address:
              </label>
              <div className='flex gap-2'>
                <input
                  type='text'
                  value={contractAddress}
                  onChange={e => setContractAddress(e.target.value)}
                  className='flex-1 p-2 border rounded'
                  placeholder='0x...'
                />
                <button
                  onClick={loadGameState}
                  disabled={loading || !contractAddress}
                  className='bg-gray-500 text-white px-4 py-2 rounded disabled:bg-gray-300'
                >
                  {loading ? 'Loading...' : 'Load State'}
                </button>
              </div>
            </div>

            <div>
              <label className='block text-sm font-medium mb-2'>
                Stake Amount (ETH):
              </label>
              <input
                type='number'
                step='0.001'
                value={stakeAmount}
                onChange={e => setStakeAmount(e.target.value)}
                className='w-full p-2 border rounded'
              />
            </div>

            <div>
              <label className='block text-sm font-medium mb-2'>
                Select Your Move:
              </label>
              {renderMoveButtons()}
            </div>

            <button
              onClick={joinGame}
              disabled={loading || !selectedMove || !contractAddress}
              className='w-full bg-blue-500 text-white p-3 rounded disabled:bg-gray-300'
            >
              {loading ? 'Joining...' : 'Join Game'}
            </button>
          </div>
        </div>
      );
    }

    return (
      <div className='space-y-4'>
        <h2 className='text-xl font-bold'>Game Status</h2>

        <div className='bg-gray-100 p-4 rounded'>
          <p>
            <strong>Contract:</strong> {gameData.contractAddress}
          </p>
          <p>
            <strong>Player 1:</strong> {gameData.j1}
          </p>
          <p>
            <strong>Player 2:</strong> {gameData.j2}
          </p>
          <p>
            <strong>Stake:</strong> {gameData.stake} ETH
          </p>
          <p>
            <strong>Status:</strong> {gameData.gameState}
          </p>
        </div>

        {gameData.gameState === GameState.WAITING_FOR_PLAYER2 &&
          gameData.isPlayer1 && (
            <div>
              <p className='mb-2'>Waiting for Player 2 to join...</p>
              <p className='text-sm text-gray-600'>
                Share this contract address: {gameData.contractAddress}
              </p>
              <button
                onClick={claimTimeout}
                disabled={loading}
                className='mt-2 bg-yellow-500 text-white px-4 py-2 rounded disabled:bg-gray-300'
              >
                {loading ? 'Claiming...' : 'Claim Timeout (5 min)'}
              </button>
            </div>
          )}

        {gameData.gameState === GameState.WAITING_FOR_PLAYER2 &&
          gameData.isPlayer2 && (
            <div>
              <label className='block text-sm font-medium mb-2'>
                Select Your Move:
              </label>
              {renderMoveButtons()}
              <button
                onClick={joinGame}
                disabled={loading || !selectedMove}
                className='w-full bg-blue-500 text-white p-3 rounded disabled:bg-gray-300 mt-2'
              >
                {loading ? 'Joining...' : 'Join Game'}
              </button>
            </div>
          )}

        {gameData.gameState === GameState.WAITING_FOR_PLAYER1_REVEAL &&
          gameData.isPlayer1 && (
            <div>
              <label className='block text-sm font-medium mb-2'>
                Select Your Move:
              </label>
              {renderMoveButtons()}

              <div className='mt-4'>
                <label className='block text-sm font-medium mb-2'>
                  Enter Your Salt:
                </label>
                <input
                  type='text'
                  value={salt}
                  onChange={e => setSalt(e.target.value)}
                  className='w-full p-2 border rounded'
                  placeholder='Enter the salt you used when creating the game'
                />
                <p className='text-xs text-gray-600 mt-1'>
                  This is the secret salt you generated when creating the game.
                  It's needed to verify your commitment.
                </p>
              </div>

              <button
                onClick={revealMove}
                disabled={loading || !selectedMove || !salt}
                className='w-full bg-purple-500 text-white p-3 rounded disabled:bg-gray-300 mt-2'
              >
                {loading ? 'Revealing...' : 'Reveal Move'}
              </button>
            </div>
          )}

        {gameData.gameState === GameState.WAITING_FOR_PLAYER1_REVEAL &&
          gameData.isPlayer2 && (
            <div>
              <p className='mb-2'>
                Waiting for Player 1 to reveal their move...
              </p>
              <button
                onClick={claimTimeout}
                disabled={loading}
                className='bg-yellow-500 text-white px-4 py-2 rounded disabled:bg-gray-300'
              >
                {loading ? 'Claiming...' : 'Claim Timeout (5 min)'}
              </button>
            </div>
          )}

        {gameData.gameState === GameState.COMPLETED && (
          <div className='bg-green-100 p-4 rounded'>
            <h3 className='font-bold text-green-800 mb-2'>
              🎮 Game Completed!
            </h3>
            <p className='text-green-800'>
              The funds have been distributed according to the game result.
              Check your wallet balance to see the transaction.
            </p>
            <p className='text-sm text-green-700 mt-2'>
              <strong>Contract:</strong> {gameData.contractAddress}
            </p>
          </div>
        )}

        {gameData.gameState === GameState.TIMEOUT && (
          <div className='bg-yellow-100 p-4 rounded'>
            <p className='text-yellow-800'>
              Game timed out. Funds have been recovered.
            </p>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className='max-w-2xl mx-auto p-6'>
      <h1 className='text-3xl font-bold text-center mb-8'>
        Rock Paper Scissors Lizard Spock
      </h1>

      {!isConnected ? (
        <div className='text-center'>
          <button
            onClick={connectWallet}
            disabled={loading}
            className='bg-blue-500 text-white px-6 py-3 rounded-lg disabled:bg-gray-300'
          >
            {loading ? 'Connecting...' : 'Connect MetaMask'}
          </button>
          <p className='mt-4 text-sm text-gray-600'>
            Make sure you are connected to Sepolia testnet
          </p>
        </div>
      ) : (
        <div className='space-y-6'>
          <div className='bg-blue-100 p-4 rounded'>
            <p>
              <strong>Connected:</strong> {String(account)}
            </p>
            <p>
              <strong>Network:</strong> Sepolia Testnet
            </p>
          </div>

          {error && (
            <div className='bg-red-100 p-4 rounded text-red-800'>{error}</div>
          )}

          {gameStatus && (
            <div className='bg-green-100 p-4 rounded text-green-800'>
              {gameStatus}
            </div>
          )}

          {currentView === 'home' ? (
            <div className='space-y-6'>
              <div className='bg-white p-6 rounded-lg shadow-md'>
                <div className='flex space-x-4 mb-6'>
                  <button
                    onClick={() => setGameMode('create')}
                    className={`px-6 py-3 rounded-lg font-semibold ${
                      gameMode === 'create'
                        ? 'bg-green-500 text-white'
                        : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                    }`}
                  >
                    Create New Game
                  </button>
                  <button
                    onClick={() => setGameMode('join')}
                    className={`px-6 py-3 rounded-lg font-semibold ${
                      gameMode === 'join'
                        ? 'bg-blue-500 text-white'
                        : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                    }`}
                  >
                    Join Existing Game
                  </button>
                </div>

                {gameMode === 'create' && (
                  <div className='space-y-4'>
                    <h2 className='text-xl font-semibold'>Create New Game</h2>
                    <div>
                      <label className='block text-sm font-medium text-gray-700 mb-2'>
                        Select Your Move:
                      </label>
                      <div className='grid grid-cols-5 gap-2'>
                        {[Move.Rock, Move.Paper, Move.Scissors, Move.Spock, Move.Lizard].map(move => (
                          <button
                            key={move}
                            onClick={() => setCreateMove(move)}
                            className={`p-2 rounded ${
                              createMove === move
                                ? 'bg-green-500 text-white'
                                : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                            }`}
                          >
                            {getMoveName(move)}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className='block text-sm font-medium text-gray-700 mb-2'>
                        Opponent Address:
                      </label>
                      <input
                        type='text'
                        value={createOpponentAddress}
                        onChange={e => setCreateOpponentAddress(e.target.value)}
                        placeholder='0x...'
                        className='w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent'
                      />
                    </div>

                    <div>
                      <label className='block text-sm font-medium text-gray-700 mb-2'>
                        Stake Amount (ETH):
                      </label>
                      <input
                        type='number'
                        step='0.001'
                        value={createStakeAmount}
                        onChange={e => setCreateStakeAmount(e.target.value)}
                        className='w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent'
                      />
                    </div>

                    <button
                      onClick={createGame}
                      disabled={loading || !createMove || !createOpponentAddress || !createStakeAmount}
                      className='w-full bg-green-500 text-white py-3 rounded-lg disabled:bg-gray-300 hover:bg-green-600'
                    >
                      {loading ? 'Creating Game...' : 'Create Game'}
                    </button>
                  </div>
                )}

                {gameMode === 'join' && (
                  <div className='space-y-4'>
                    <h2 className='text-xl font-semibold'>Join Existing Game</h2>
                    <div>
                      <label className='block text-sm font-medium text-gray-700 mb-2'>
                        Contract Address:
                      </label>
                      <input
                        type='text'
                        value={joinContractAddress}
                        onChange={e => setJoinContractAddress(e.target.value)}
                        placeholder='0x...'
                        className='w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent'
                      />
                    </div>

                    <div>
                      <label className='block text-sm font-medium text-gray-700 mb-2'>
                        Select Your Move:
                      </label>
                      <div className='grid grid-cols-5 gap-2'>
                        {[Move.Rock, Move.Paper, Move.Scissors, Move.Spock, Move.Lizard].map(move => (
                          <button
                            key={move}
                            onClick={() => setJoinMove(move)}
                            className={`p-2 rounded ${
                              joinMove === move
                                ? 'bg-blue-500 text-white'
                                : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                            }`}
                          >
                            {getMoveName(move)}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className='block text-sm font-medium text-gray-700 mb-2'>
                        Stake Amount (ETH):
                      </label>
                      <input
                        type='number'
                        step='0.001'
                        value={joinStakeAmount}
                        onChange={e => setJoinStakeAmount(e.target.value)}
                        className='w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent'
                      />
                    </div>

                    <div className='flex space-x-2'>
                      <button
                        onClick={joinGame}
                        disabled={loading || !joinMove || !joinStakeAmount || !joinContractAddress}
                        className='flex-1 bg-blue-500 text-white py-3 rounded-lg disabled:bg-gray-300 hover:bg-blue-600'
                      >
                        {loading ? 'Joining...' : 'Join Game'}
                      </button>
                      <button
                        onClick={loadGameState}
                        disabled={loading || !joinContractAddress}
                        className='flex-1 bg-purple-500 text-white py-3 rounded-lg disabled:bg-gray-300 hover:bg-purple-600'
                      >
                        {loading ? 'Loading...' : 'Load State'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className='space-y-6'>
              <div className='flex items-center justify-between mb-8'>
                <h2 className='text-xl font-semibold'>Game Status</h2>
                <button
                  onClick={() => setCurrentView('home')}
                  className='bg-gray-500 text-white px-4 py-2 rounded-lg hover:bg-gray-600'
                >
                  ← Back to Home
                </button>
              </div>

              {gameData && (
                <div className='bg-white p-6 rounded-lg shadow-md'>
                  <div className='space-y-2 text-sm'>
                    <p><strong>Contract:</strong> {gameData.contractAddress}</p>
                    <p><strong>Player 1:</strong> {gameData.j1}</p>
                    <p><strong>Player 2:</strong> {gameData.j2}</p>
                    <p><strong>Stake:</strong> {gameData.stake} ETH</p>
                    <p><strong>Status:</strong> {gameData.gameState}</p>
                  </div>

                  {gameData.gameState === GameState.WAITING_FOR_PLAYER2 && gameData.isPlayer1 && (
                    <div className='mt-6 space-y-4'>
                      <h3 className='text-lg font-semibold'>Waiting for Player 2</h3>
                      <p className='text-gray-600'>
                        Share this contract address: {gameData.contractAddress}
                      </p>
                      <button
                        onClick={claimTimeout}
                        disabled={loading}
                        className='w-full bg-yellow-500 text-white py-3 rounded-lg disabled:bg-gray-300 hover:bg-yellow-600'
                      >
                        {loading ? 'Claiming...' : 'Claim Timeout (5 min)'}
                      </button>
                    </div>
                  )}

                  {gameData.gameState === GameState.WAITING_FOR_PLAYER1_REVEAL && gameData.isPlayer2 && (
                    <div className='mt-6 space-y-4'>
                      <h3 className='text-lg font-semibold'>Waiting for Player 1</h3>
                      <p className='text-gray-600'>
                        Player 1 needs to reveal their move...
                      </p>
                      <button
                        onClick={claimTimeout}
                        disabled={loading}
                        className='w-full bg-yellow-500 text-white py-3 rounded-lg disabled:bg-gray-300 hover:bg-yellow-600'
                      >
                        {loading ? 'Claiming...' : 'Claim Timeout (5 min)'}
                      </button>
                    </div>
                  )}

                  {gameData.isPlayer1 && gameData.gameState === GameState.WAITING_FOR_PLAYER1_REVEAL && (
                    <div className='mt-6 space-y-4'>
                      <h3 className='text-lg font-semibold'>Reveal Your Move</h3>
                      <div>
                        <label className='block text-sm font-medium text-gray-700 mb-2'>
                          Select Your Move:
                        </label>
                        <div className='grid grid-cols-5 gap-2'>
                          {[Move.Rock, Move.Paper, Move.Scissors, Move.Spock, Move.Lizard].map(move => (
                            <button
                              key={move}
                              onClick={() => setSelectedMove(move)}
                              className={`p-2 rounded ${
                                selectedMove === move
                                  ? 'bg-blue-500 text-white'
                                  : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                              }`}
                            >
                              {getMoveName(move)}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div>
                        <label className='block text-sm font-medium text-gray-700 mb-2'>
                          Enter Your Salt:
                        </label>
                        <input
                          type='text'
                          value={salt}
                          onChange={e => setSalt(e.target.value)}
                          placeholder='0x...'
                          className='w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent'
                        />
                      </div>
                      <button
                        onClick={revealMove}
                        disabled={loading || !salt || !selectedMove}
                        className='w-full bg-green-500 text-white py-3 rounded-lg disabled:bg-gray-300 hover:bg-green-600'
                      >
                        {loading ? 'Revealing...' : 'Reveal Move'}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {salt && (
            <div className='bg-yellow-100 border border-yellow-300 p-4 rounded'>
              <h3 className='font-bold text-yellow-800 mb-2'>
                ⚠️ IMPORTANT: Save Your Salt!
              </h3>
              <p className='text-sm'>
                <strong>Salt:</strong> {salt}
              </p>
              <p className='text-sm'>
                <strong>Commitment:</strong> {commitment}
              </p>
              <p className='text-xs text-yellow-700 mt-2'>
                <strong>You MUST save this salt!</strong> You'll need it to
                reveal your move later. If you lose it, you won't be able to
                complete the game and will lose your stake.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
