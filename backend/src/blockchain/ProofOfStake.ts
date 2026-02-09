export interface Staker {
  address: string;
  stake: number;
}

export class ProofOfStake {
  private stakers: Map<string, number> = new Map();
  private readonly MIN_STAKE = 10;

  addStake(address: string, amount: number): boolean {
    if (amount < this.MIN_STAKE && !this.stakers.has(address)) {
      return false;
    }
    const current = this.stakers.get(address) || 0;
    this.stakers.set(address, current + amount);
    return true;
  }

  removeStake(address: string, amount: number): boolean {
    const current = this.stakers.get(address) || 0;
    if (current < amount) return false;
    const remaining = current - amount;
    if (remaining === 0) {
      this.stakers.delete(address);
    } else {
      this.stakers.set(address, remaining);
    }
    return true;
  }

  getStake(address: string): number {
    return this.stakers.get(address) || 0;
  }

  getAllStakers(): Staker[] {
    const stakers: Staker[] = [];
    this.stakers.forEach((stake, address) => {
      stakers.push({ address, stake });
    });
    return stakers;
  }

  getTotalStaked(): number {
    let total = 0;
    this.stakers.forEach((stake) => {
      total += stake;
    });
    return total;
  }

  selectValidator(): string | null {
    const stakers = this.getAllStakers();
    if (stakers.length === 0) return null;

    const totalStake = this.getTotalStaked();
    let random = Math.random() * totalStake;

    for (const staker of stakers) {
      random -= staker.stake;
      if (random <= 0) {
        return staker.address;
      }
    }

    return stakers[stakers.length - 1].address;
  }

  calculateReward(validatorAddress: string, transactionFees: number): number {
    const stake = this.getStake(validatorAddress);
    const totalStaked = this.getTotalStaked();
    if (totalStaked === 0) return 0;
    const proportion = stake / totalStaked;
    return transactionFees * proportion * 0.5;
  }

  loadStakers(stakers: Staker[]): void {
    this.stakers.clear();
    for (const s of stakers) {
      this.stakers.set(s.address, s.stake);
    }
  }
}
