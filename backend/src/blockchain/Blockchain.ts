import { Block, Transaction } from './Block';
import { ProofOfStake } from './ProofOfStake';
import { v4 as uuidv4 } from 'uuid';

export class Blockchain {
  public chain: Block[] = [];
  public pendingTransactions: Transaction[] = [];
  public pos: ProofOfStake;

  private readonly TRANSACTION_FEE_RATE = 0.02; // 2% fee
  private readonly BLOCK_SIZE = 10;

  // MarcoPolo Coin economics
  private readonly MAX_SUPPLY = 100_000_000;
  private readonly INITIAL_PRICE = 1.0;
  private circulatingSupply = 0;

  constructor() {
    this.pos = new ProofOfStake();
    this.createGenesisBlock();
  }

  private createGenesisBlock(): void {
    const genesis = new Block(0, [], '0', 'genesis');
    this.chain.push(genesis);
  }

  getLatestBlock(): Block {
    return this.chain[this.chain.length - 1];
  }

  getCoinPrice(): number {
    // Bonding curve: price increases as more coins are in circulation
    const supplyRatio = this.circulatingSupply / this.MAX_SUPPLY;
    return this.INITIAL_PRICE * (1 + supplyRatio * 10);
  }

  getCirculatingSupply(): number {
    return this.circulatingSupply;
  }

  getMaxSupply(): number {
    return this.MAX_SUPPLY;
  }

  buyCoin(buyerAddress: string, usdAmount: number): Transaction | null {
    const price = this.getCoinPrice();
    const coinAmount = usdAmount / price;

    if (this.circulatingSupply + coinAmount > this.MAX_SUPPLY) {
      return null;
    }

    this.circulatingSupply += coinAmount;

    const tx: Transaction = {
      id: uuidv4(),
      from: 'MINT',
      to: buyerAddress,
      amount: coinAmount,
      type: 'buy_coin',
      timestamp: Date.now(),
      data: { usdPaid: usdAmount, pricePerCoin: price },
    };

    this.pendingTransactions.push(tx);
    return tx;
  }

  sellCoin(sellerAddress: string, coinAmount: number): Transaction | null {
    if (coinAmount <= 0) return null;

    const price = this.getCoinPrice();
    this.circulatingSupply = Math.max(0, this.circulatingSupply - coinAmount);

    const tx: Transaction = {
      id: uuidv4(),
      from: sellerAddress,
      to: 'BURN',
      amount: coinAmount,
      type: 'sell_coin',
      timestamp: Date.now(),
      data: { usdReceived: coinAmount * price, pricePerCoin: price },
    };

    this.pendingTransactions.push(tx);
    return tx;
  }

  createTransaction(from: string, to: string, amount: number, type: Transaction['type'], data?: Record<string, unknown>): Transaction {
    const fee = amount * this.TRANSACTION_FEE_RATE;
    const tx: Transaction = {
      id: uuidv4(),
      from,
      to,
      amount,
      type,
      timestamp: Date.now(),
      data: { ...data, fee },
    };
    this.pendingTransactions.push(tx);
    return tx;
  }

  processBlock(): Block | null {
    if (this.pendingTransactions.length === 0) return null;

    const validator = this.pos.selectValidator();
    const validatorAddress = validator || 'system';

    const txBatch = this.pendingTransactions.splice(0, this.BLOCK_SIZE);

    // Calculate total fees for validator reward
    let totalFees = 0;
    for (const tx of txBatch) {
      if (tx.data && typeof tx.data.fee === 'number') {
        totalFees += tx.data.fee;
      }
    }

    // Add reward transaction for validator
    if (validator && totalFees > 0) {
      const reward = this.pos.calculateReward(validatorAddress, totalFees);
      if (reward > 0) {
        txBatch.push({
          id: uuidv4(),
          from: 'SYSTEM',
          to: validatorAddress,
          amount: reward,
          type: 'reward',
          timestamp: Date.now(),
          data: { totalFees },
        });
      }
    }

    const previousBlock = this.getLatestBlock();
    const newBlock = new Block(
      previousBlock.index + 1,
      txBatch,
      previousBlock.hash,
      validatorAddress,
    );

    this.chain.push(newBlock);
    return newBlock;
  }

  isChainValid(): boolean {
    for (let i = 1; i < this.chain.length; i++) {
      const current = this.chain[i];
      const previous = this.chain[i - 1];

      if (current.hash !== current.calculateHash()) return false;
      if (current.previousHash !== previous.hash) return false;
    }
    return true;
  }

  getTransactionHistory(address: string): Transaction[] {
    const history: Transaction[] = [];
    for (const block of this.chain) {
      for (const tx of block.transactions) {
        if (tx.from === address || tx.to === address) {
          history.push(tx);
        }
      }
    }
    return history;
  }

  setCirculatingSupply(supply: number): void {
    this.circulatingSupply = supply;
  }
}
