export enum Move {
  Null = 0,
  Rock = 1,
  Paper = 2,
  Scissors = 3,
  Spock = 4,
  Lizard = 5,
}

export enum GameState {
  WAITING_FOR_PLAYER2 = 'waiting_for_player2',
  WAITING_FOR_PLAYER1_REVEAL = 'waiting_for_player1_reveal',
  COMPLETED = 'completed',
  TIMEOUT = 'timeout',
}
