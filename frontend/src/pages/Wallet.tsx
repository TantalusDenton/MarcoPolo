import { useState, useEffect } from 'react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function Wallet() {
  const { user } = useAuth();
  const [walletInfo, setWalletInfo] = useState<any>(null);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [stakers, setStakers] = useState<any>(null);
  const [buyAmount, setBuyAmount] = useState('');
  const [sellAmount, setSellAmount] = useState('');
  const [stakeAmount, setStakeAmount] = useState('');
  const [unstakeAmount, setUnstakeAmount] = useState('');
  const [activeTab, setActiveTab] = useState<'buy' | 'sell' | 'stake' | 'unstake'>('buy');
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [balance, txs, stakerData] = await Promise.all([
        api.getBalance(),
        api.getTransactions(),
        api.getStakers(),
      ]);
      setWalletInfo(balance);
      setTransactions(txs);
      setStakers(stakerData);
    } catch (err) {
      console.error('Failed to load wallet data:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleBuy = async () => {
    const usd = parseFloat(buyAmount);
    if (!usd || usd <= 0) return;
    setProcessing(true);
    try {
      await api.buyCoin(usd);
      setBuyAmount('');
      loadData();
    } catch (err) {
      alert((err as Error).message);
    } finally {
      setProcessing(false);
    }
  };

  const handleSell = async () => {
    const amount = parseFloat(sellAmount);
    if (!amount || amount <= 0) return;
    setProcessing(true);
    try {
      const result = await api.sellCoin(amount);
      alert(`Sold! You received $${result.usdReceived.toFixed(2)} USD`);
      setSellAmount('');
      loadData();
    } catch (err) {
      alert((err as Error).message);
    } finally {
      setProcessing(false);
    }
  };

  const handleStake = async () => {
    const amount = parseFloat(stakeAmount);
    if (!amount || amount <= 0) return;
    setProcessing(true);
    try {
      await api.stake(amount);
      setStakeAmount('');
      loadData();
    } catch (err) {
      alert((err as Error).message);
    } finally {
      setProcessing(false);
    }
  };

  const handleUnstake = async () => {
    const amount = parseFloat(unstakeAmount);
    if (!amount || amount <= 0) return;
    setProcessing(true);
    try {
      await api.unstake(amount);
      setUnstakeAmount('');
      loadData();
    } catch (err) {
      alert((err as Error).message);
    } finally {
      setProcessing(false);
    }
  };

  if (!user) return <div className="auth-page"><p>Please log in to access your wallet.</p></div>;
  if (loading) return <div className="loading">Loading wallet...</div>;

  const estimatedCoins = buyAmount ? parseFloat(buyAmount) / (walletInfo?.coinPrice || 1) : 0;
  const estimatedUsd = sellAmount ? parseFloat(sellAmount) * (walletInfo?.coinPrice || 1) : 0;

  return (
    <div className="wallet-page">
      <h1>MPC Wallet</h1>

      <div className="wallet-overview">
        <div className="wallet-card balance-card">
          <h3>Available Balance</h3>
          <div className="balance-amount">{walletInfo?.balance?.toFixed(4) || '0'} MPC</div>
          <div className="balance-usd">
            ~${((walletInfo?.balance || 0) * (walletInfo?.coinPrice || 0)).toFixed(2)} USD
          </div>
        </div>
        <div className="wallet-card">
          <h3>Staked</h3>
          <div className="balance-amount">{walletInfo?.stakedAmount?.toFixed(4) || '0'} MPC</div>
          <p className="wallet-hint">Earn rewards by validating transactions</p>
        </div>
        <div className="wallet-card">
          <h3>MPC Price</h3>
          <div className="balance-amount">${walletInfo?.coinPrice?.toFixed(4) || '1.0000'}</div>
          <p className="wallet-hint">
            Supply: {Math.floor(walletInfo?.circulatingSupply || 0).toLocaleString()} / {(walletInfo?.maxSupply || 0).toLocaleString()}
          </p>
        </div>
      </div>

      <div className="wallet-actions">
        <div className="tab-bar">
          {(['buy', 'sell', 'stake', 'unstake'] as const).map((tab) => (
            <button
              key={tab}
              className={`tab ${activeTab === tab ? 'active' : ''}`}
              onClick={() => setActiveTab(tab)}
            >
              {tab.charAt(0).toUpperCase() + tab.slice(1)}
            </button>
          ))}
        </div>

        <div className="tab-content">
          {activeTab === 'buy' && (
            <div className="action-form">
              <h3>Buy MPC Coins</h3>
              <p>Purchase MarcoPolo Coins to buy products and become a platform owner.</p>
              <div className="form-group">
                <label>USD Amount</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={buyAmount}
                  onChange={(e) => setBuyAmount(e.target.value)}
                  placeholder="Enter USD amount"
                />
              </div>
              {estimatedCoins > 0 && (
                <p className="estimate">You'll receive ~{estimatedCoins.toFixed(4)} MPC</p>
              )}
              <button className="btn btn-primary" onClick={handleBuy} disabled={processing}>
                {processing ? 'Processing...' : 'Buy MPC'}
              </button>
            </div>
          )}

          {activeTab === 'sell' && (
            <div className="action-form">
              <h3>Sell MPC Coins</h3>
              <p>Convert your MPC back to USD.</p>
              <div className="form-group">
                <label>MPC Amount</label>
                <input
                  type="number"
                  step="0.0001"
                  min="0"
                  max={walletInfo?.balance || 0}
                  value={sellAmount}
                  onChange={(e) => setSellAmount(e.target.value)}
                  placeholder="Enter MPC amount"
                />
              </div>
              {estimatedUsd > 0 && (
                <p className="estimate">You'll receive ~${estimatedUsd.toFixed(2)} USD</p>
              )}
              <button className="btn btn-primary" onClick={handleSell} disabled={processing}>
                {processing ? 'Processing...' : 'Sell MPC'}
              </button>
            </div>
          )}

          {activeTab === 'stake' && (
            <div className="action-form">
              <h3>Stake MPC</h3>
              <p>Stake your coins to validate transactions and earn rewards. Minimum: 10 MPC.</p>
              <div className="form-group">
                <label>Amount to Stake</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  max={walletInfo?.balance || 0}
                  value={stakeAmount}
                  onChange={(e) => setStakeAmount(e.target.value)}
                  placeholder="Enter MPC amount"
                />
              </div>
              <button className="btn btn-primary" onClick={handleStake} disabled={processing}>
                {processing ? 'Processing...' : 'Stake MPC'}
              </button>
            </div>
          )}

          {activeTab === 'unstake' && (
            <div className="action-form">
              <h3>Unstake MPC</h3>
              <p>Return staked coins to your available balance.</p>
              <div className="form-group">
                <label>Amount to Unstake</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  max={walletInfo?.stakedAmount || 0}
                  value={unstakeAmount}
                  onChange={(e) => setUnstakeAmount(e.target.value)}
                  placeholder="Enter MPC amount"
                />
              </div>
              <button className="btn btn-primary" onClick={handleUnstake} disabled={processing}>
                {processing ? 'Processing...' : 'Unstake MPC'}
              </button>
            </div>
          )}
        </div>
      </div>

      {stakers && stakers.stakers.length > 0 && (
        <div className="stakers-section">
          <h2>Top Stakers</h2>
          <table className="stakers-table">
            <thead>
              <tr>
                <th>Rank</th>
                <th>Wallet</th>
                <th>Staked</th>
              </tr>
            </thead>
            <tbody>
              {stakers.stakers.slice(0, 10).map((s: any, i: number) => (
                <tr key={s.wallet_address}>
                  <td>{i + 1}</td>
                  <td className="wallet-addr">{s.wallet_address}</td>
                  <td>{s.stake_amount.toFixed(2)} MPC</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {transactions.length > 0 && (
        <div className="transactions-section">
          <h2>Transaction History</h2>
          <div className="transactions-list">
            {transactions.map((tx) => (
              <div key={tx.id} className="transaction-item">
                <div className="tx-type">{tx.type.replace('_', ' ').toUpperCase()}</div>
                <div className="tx-amount">
                  {tx.to === user?.walletAddress ? '+' : '-'}{tx.amount.toFixed(4)} MPC
                </div>
                <div className="tx-date">{new Date(tx.timestamp).toLocaleString()}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
