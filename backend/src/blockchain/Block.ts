import SHA256 from 'crypto-js/sha256';

export interface Transaction {
  id: string;
  from: string;
  to: string;
  amount: number;
  type: 'transfer' | 'purchase' | 'stake' | 'unstake' | 'reward' | 'buy_coin' | 'sell_coin';
  timestamp: number;
  data?: Record<string, unknown>;
}

export class Block {
  public hash: string;
  public timestamp: number;

  constructor(
    public index: number,
    public transactions: Transaction[],
    public previousHash: string,
    public validator: string,
    public nonce: number = 0,
  ) {
    this.timestamp = Date.now();
    this.hash = this.calculateHash();
  }

  calculateHash(): string {
    return SHA256(
      this.index +
      this.previousHash +
      this.timestamp +
      JSON.stringify(this.transactions) +
      this.validator +
      this.nonce
    ).toString();
  }
}
