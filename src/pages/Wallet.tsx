import { useCallback, useEffect, useState } from 'react';
import { apiBody, apiFetch } from '../lib/api';
import { useToast } from '../contexts/ToastContext';

type WalletData = { balance: number; total_credited: number; total_spent: number };
type Payment = { id: string; amount: number; method: string; target: string; status: string; validation: string; transaction_reference: string; created_at: string };

export default function Wallet() {
  const { push } = useToast();
  const [wallet, setWallet] = useState<WalletData | null>(null);
  const [history, setHistory] = useState<Payment[]>([]);
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [amount, setAmount] = useState('20');
  const [network, setNetwork] = useState('TRC20');
  const [reference, setReference] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const [w, h, s] = await Promise.all([
        apiFetch<{ wallet: WalletData }>('/api/wallet'),
        apiFetch<{ payments: Payment[] }>('/api/wallet/history'),
        apiFetch<Record<string, string>>('/api/settings'),
      ]);
      setWallet(w.wallet); setHistory(h.payments || []); setSettings(s || {});
    } catch (e) { push(e instanceof Error ? e.message : 'Chargement du portefeuille impossible', 'error'); }
  }, [push]);

  useEffect(() => { void load(); }, [load]);

  const submit = async () => {
    const value = Number(amount);
    if (!Number.isFinite(value) || value < 1) { push('Montant minimum : 1 USD.', 'error'); return; }
    if (reference.trim().length < 3) { push('Saisis le hash ou la référence de transaction crypto.', 'error'); return; }
    setBusy(true);
    try {
      await apiFetch('/api/wallet/recharge', { ...apiBody({ amount: value, method: 'crypto', reference: reference.trim(), proofUrl: `network:${network}` }) });
      push('Demande envoyée. Le solde sera crédité après vérification du paiement.', 'success');
      setReference(''); await load();
    } catch (e) { push(e instanceof Error ? e.message : 'Demande impossible', 'error'); }
    finally { setBusy(false); }
  };

  const address = network === 'TRC20' ? settings.crypto_usdt_trc20_address : network === 'ERC20' ? settings.crypto_usdt_erc20_address : settings.crypto_btc_address;
  return <section className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
    <h1 className="section-title">Mon portefeuille</h1>
    <div className="mt-6 grid gap-4 sm:grid-cols-3">
      <div className="card p-5"><p className="text-sm text-muted">Solde disponible</p><p className="mt-2 text-3xl font-bold text-accent">${Number(wallet?.balance || 0).toFixed(2)}</p></div>
      <div className="card p-5"><p className="text-sm text-muted">Total rechargé</p><p className="mt-2 text-2xl font-bold">${Number(wallet?.total_credited || 0).toFixed(2)}</p></div>
      <div className="card p-5"><p className="text-sm text-muted">Total dépensé</p><p className="mt-2 text-2xl font-bold">${Number(wallet?.total_spent || 0).toFixed(2)}</p></div>
    </div>
    <div className="card mt-6 p-6">
      <h2 className="text-xl font-semibold">Recharger par cryptomonnaie</h2>
      <p className="mt-2 text-sm text-muted">Effectue le transfert sur l'adresse affichée, puis indique le hash de transaction. Le crédit est manuel après vérification par l'administration.</p>
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <label className="text-sm">Réseau<select className="input mt-1 w-full" value={network} onChange={e => setNetwork(e.target.value)}><option value="TRC20">USDT — TRC20</option><option value="ERC20">USDT — ERC20</option><option value="BTC">Bitcoin</option></select></label>
        <label className="text-sm">Montant demandé (USD)<input className="input mt-1 w-full" type="number" min="1" step="0.01" value={amount} onChange={e => setAmount(e.target.value)} /></label>
      </div>
      <div className="mt-4 rounded-xl border border-line bg-black/20 p-4"><p className="text-xs text-muted">Adresse de réception — {network}</p><p className="mt-2 break-all font-mono text-sm">{address || 'Adresse non configurée. Contacte l’administration avant tout transfert.'}</p></div>
      <label className="mt-4 block text-sm">Hash / référence de transaction<input className="input mt-1 w-full" value={reference} onChange={e => setReference(e.target.value)} placeholder="TXID de la transaction" /></label>
      <button disabled={busy || !address} onClick={submit} className="btn-primary mt-5 disabled:opacity-50">{busy ? 'Envoi...' : 'Soumettre ma recharge'}</button>
      <p className="mt-3 text-xs text-muted">Ne transfère rien tant que l'adresse n'est pas configurée et vérifiée. Une capture d'écran seule ne constitue pas une confirmation de paiement.</p>
    </div>
    <div className="card mt-6 overflow-hidden"><div className="border-b border-line p-5"><h2 className="font-semibold">Historique des transactions</h2></div><div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="text-muted"><tr><th className="p-3">Date</th><th className="p-3">Type</th><th className="p-3">Montant</th><th className="p-3">Statut</th></tr></thead><tbody>{history.map(p => <tr key={p.id} className="border-t border-line"><td className="p-3">{new Date(p.created_at).toLocaleString()}</td><td className="p-3">{p.target} · {p.method}</td><td className="p-3">${Number(p.amount).toFixed(2)}</td><td className="p-3">{p.status} / {p.validation}</td></tr>)}{!history.length && <tr><td className="p-4 text-muted" colSpan={4}>Aucune transaction.</td></tr>}</tbody></table></div></div>
  </section>;
}
