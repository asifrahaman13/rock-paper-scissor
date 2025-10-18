# Rock Paper Scissors Lizard Spock - Web3 Game

A secure Web3 implementation of Rock Paper Scissors Lizard Spock using Ethereum smart contracts with commitment-reveal scheme for fair gameplay.

## 🎮 Game Overview

This is a Web3 version of the classic Rock Paper Scissors Lizard Spock game where:

- **Rock** crushes **Scissors** and **Lizard**
- **Paper** covers **Rock** and disproves **Spock**
- **Scissors** cuts **Paper** and decapitates **Lizard**
- **Spock** vaporizes **Rock** and smashes **Scissors**
- **Lizard** poisons **Spock** and eats **Paper**

## 🔒 Security Features

### Commitment-Reveal Scheme

- Player 1 commits to their move using a cryptographic hash (move + salt)
- Player 2 plays their move openly
- Player 1 reveals their move and salt to determine the winner
- This prevents Player 1 from seeing Player 2's move before committing

### Attack Prevention

1. **Salt Security**: Uses cryptographically secure random salt generation
2. **Commitment Verification**: Validates commitments before revealing moves
3. **Timeout Protection**: Players can claim funds if opponent doesn't respond
4. **Input Validation**: All moves and addresses are validated
5. **Network Security**: Enforces Sepolia testnet usage

## 🚀 Getting Started

### Prerequisites

- Node.js 18+
- MetaMask wallet
- Sepolia testnet ETH (get from [Sepolia Faucet](https://sepoliafaucet.com/))

### Installation

1. Clone the repository:

```bash
git clone <repository-url>
cd kleros-game
```

2. Install dependencies:

```bash
npm install
```

3. Run the development server:

```bash
npm run dev
```

4. Open [http://localhost:3000](http://localhost:3000) in your browser

### Deployment

1. Build the application:

```bash
npm run build
```

2. Deploy to Vercel:

```bash
npx vercel --prod
```

## 🎯 How to Play

1. **Connect MetaMask**: Ensure you're on Sepolia testnet
2. **Create Game**:
   - Enter opponent's address
   - Set stake amount (in ETH)
   - Select your move
   - Click "Create Game"
3. **Join Game** (as Player 2):
   - Enter the contract address shared by Player 1
   - Select your move
   - Click "Join Game"
4. **Reveal Move** (Player 1):
   - Select the same move you committed to
   - Click "Reveal Move"
5. **Results**: Winner takes all, ties split the pot

## 📊 Mixed Strategy Nash Equilibrium Analysis

### Game Theory Analysis

In Rock Paper Scissors Lizard Spock, the **Mixed Strategy Nash Equilibrium** occurs when each player randomizes their strategy with equal probability across all moves.

**Equilibrium Strategy**: Each player should choose each move (Rock, Paper, Scissors, Spock, Lizard) with probability **1/5 = 20%**.

### Mathematical Proof

For a player to be indifferent between all strategies, the expected payoff from each move must be equal. Let p₁, p₂, p₃, p₄, p₅ be the probabilities of choosing Rock, Paper, Scissors, Spock, Lizard respectively.

The payoff matrix shows:

- Rock beats Scissors and Lizard (2 wins)
- Paper beats Rock and Spock (2 wins)
- Scissors beats Paper and Lizard (2 wins)
- Spock beats Rock and Scissors (2 wins)
- Lizard beats Spock and Paper (2 wins)

Each move beats exactly 2 other moves and loses to 2 others, creating a symmetric game.

**Equilibrium Condition**: p₁ = p₂ = p₃ = p₄ = p₅ = 1/5

This ensures no player can gain an advantage by deviating from the mixed strategy.

### Strategic Implications

1. **No Pure Strategy Dominance**: No single move is always better
2. **Randomization Required**: Players must randomize to avoid being exploited
3. **Equal Probability**: Each move has equal expected value
4. **Fair Game**: The game is inherently fair with no first-mover advantage

## 🔧 Technical Implementation

### Smart Contract Features

- **Commitment Scheme**: Uses keccak256 hashing for move commitments
- **Timeout Mechanism**: 5-minute timeout for each phase
- **Fund Recovery**: Automatic fund distribution based on game outcome
- **Gas Optimization**: Efficient contract design for minimal gas costs

### Frontend Features

- **MetaMask Integration**: Seamless wallet connection
- **Network Detection**: Automatic Sepolia testnet detection
- **Real-time Updates**: Live game state monitoring
- **Error Handling**: Comprehensive error messages and recovery

## 🛡️ Security Considerations

### Potential Attacks and Mitigations

1. **Front-running**:
   - **Attack**: Player 2 sees Player 1's transaction and front-runs
   - **Mitigation**: Commitment-reveal scheme prevents this

2. **Salt Guessing**:
   - **Attack**: Brute force salt to determine committed move
   - **Mitigation**: 256-bit cryptographically secure salt generation

3. **Transaction Replay**:
   - **Attack**: Replay transactions to manipulate game state
   - **Mitigation**: Contract state validation and nonce protection

4. **Timeout Exploitation**:
   - **Attack**: Deliberately timeout to prevent opponent from winning
   - **Mitigation**: Timeout mechanism allows fund recovery

## 📝 Contract Addresses

**Sepolia Testnet**:

- RPS Contract: `TBD` (to be deployed)
- Hasher Contract: `TBD` (to be deployed)

## 🧪 Testing

The application is designed for testing on Sepolia testnet. Get test ETH from:

- [Sepolia Faucet](https://sepoliafaucet.com/)
- [Alchemy Faucet](https://sepoliafaucet.com/)

## 📄 License

This project is licensed under the MIT License.

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Commit your changes
4. Push to the branch
5. Create a Pull Request

## 📞 Support

For questions or support, please contact the development team or create an issue in the repository.

---

**⚠️ Disclaimer**: This is a demonstration project for educational purposes. Always test thoroughly before using with real funds.
