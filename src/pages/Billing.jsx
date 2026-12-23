import { useEffect, useState } from "react";
import { cancelSubscription, createSubscriptionCheckout, getPlans, getSubscription, verifySubscriptionCheckout } from "../api";

function loadRazorpay() {
  if (window.Razorpay) return Promise.resolve(true);
  return new Promise((resolve) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

const benefits = {
  premium: ["Profile matched job alerts", "Job fit scoring", "Application tracking"],
  pro: ["Everything in Premium", "AI cover letter generation", "Tailored resume suggestions", "Automatic application preparation for review"],
};

export default function Billing() {
  const [testMode, setTestMode] = useState(true);
  const [plans, setPlans] = useState([]);
  const [policyVersion, setPolicyVersion] = useState("");
  const [subscription, setSubscription] = useState(null);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const [awaitingCharge, setAwaitingCharge] = useState(null);

  useEffect(() => {
    if (!awaitingCharge) return;
    let stopped = false;
    let timer;
    let attempts = 0;
    async function poll() {
      attempts++;
      try {
        const { data } = await getSubscription();
        if (stopped) return;
        const current = data.subscription;
        if (current.providerSubscriptionId !== awaitingCharge) {
          setAwaitingCharge(null);
          return;
        }
        setSubscription(current);
        if (new Date(current.paidThrough) > new Date()) {
          setNotice("Your " + current.plan + " subscription is active.");
          setAwaitingCharge(null);
          return;
        }
        if (["cancelled", "expired", "halted"].includes(current.status)) {
          setNotice("Subscription " + current.status + ". Check your billing status before retrying.");
          setAwaitingCharge(null);
          return;
        }
      } catch {
        // A temporary network failure should not interrupt confirmation.
      }
      if (stopped) return;
      if (attempts < 20) timer = setTimeout(poll, 3000);
      else {
        setNotice("Still waiting for payment confirmation. Refresh status in a few minutes before trying again.");
        setAwaitingCharge(null);
      }
    }
    poll();
    return () => { stopped = true; clearTimeout(timer); };
  }, [awaitingCharge]);

  async function refresh() {
    const [plansResult, subscriptionResult] = await Promise.allSettled([getPlans(), getSubscription()]);
    if (plansResult.status === "fulfilled") {
      setPlans(plansResult.value.data.plans.filter((item) => item.id !== "free"));
      setTestMode(plansResult.value.data.mode !== "live");
      setPolicyVersion(plansResult.value.data.policyVersion || "");
    } else {
      setPlans([
        { id: "premium", name: "Job Orbit Premium", price: 149, currency: "INR", interval: "month", checkoutAvailable: false },
        { id: "pro", name: "Job Orbit Pro", price: 249, currency: "INR", interval: "month", checkoutAvailable: false },
      ]);
      setError("Billing is temporarily unavailable. Please try again shortly.");
    }
    if (subscriptionResult.status === "fulfilled") setSubscription(subscriptionResult.value.data.subscription);
    else { setSubscription(null); setError("Could not load your subscription. Please refresh."); }
  }
  useEffect(() => { refresh().catch((err) => setError(err.response?.data?.message || "Could not load billing details.")); }, []);

  async function subscribe(plan) {
    setBusy(true); setError(""); setNotice("");
    try {
      const loaded = await loadRazorpay();
      if (!loaded) throw new Error("Razorpay Checkout could not load. Please check your connection and retry.");
      const { data } = await createSubscriptionCheckout({ plan: plan.id, acceptedTerms, policyVersion });
      const checkout = new window.Razorpay({
        key: data.keyId, subscription_id: data.subscriptionId, name: "Job Orbit",
        description: `${plan.name} monthly subscription`,
        prefill: { name: data.name, email: data.email }, theme: { color: "#6157d9" },
        handler: async (response) => {
          try {
            const result = await verifySubscriptionCheckout(response);
            setNotice(result.data.message);
            setAwaitingCharge(data.subscriptionId);
          } catch (err) { setError(err.response?.data?.message || "Payment could not be verified."); }
          finally { setBusy(false); }
        },
        modal: { ondismiss: () => { setBusy(false); refresh(); } },
      });
      checkout.on("payment.failed", (response) => { setError(response.error?.description || "Payment failed. Please try again."); setBusy(false); });
      checkout.open();
    } catch (err) { setError(err.response?.data?.message || err.message || "Checkout could not start."); setBusy(false); }
  }

  async function cancel() {
    if (!window.confirm(!isPaid ? "Cancel this pending subscription?" : "Stop future renewals at the end of your current paid month? Your access will continue until that date.")) return;
    setBusy(true); setError("");
    try { const result = await cancelSubscription(); setNotice(result.data.message); await refresh(); }
    catch (err) { setError(err.response?.data?.message || "Cancellation failed."); }
    finally { setBusy(false); }
  }

  const isPaid = ["premium", "pro"].includes(subscription?.plan) && subscription?.paidThrough && new Date(subscription.paidThrough) > new Date();
  const open = subscription?.providerSubscriptionId && !["cancelled","completed","expired","inactive"].includes(subscription.status);
  return <section>
    {testMode && plans.some(p => p.checkoutAvailable) && <p role="status">Test checkout only. No real payment will be collected.</p>}
    <button className="btn btn-outline btn-sm" onClick={refresh} disabled={busy}>Refresh status</button>
    <header className="page-header"><div className="page-title">Plan & billing</div><div className="page-sub">Choose a monthly plan for your job search.</div></header>
    {notice && <div className="alert alert-success">{notice}</div>}{error && <div className="alert alert-error">{error}</div>}
    <p className="text-xs text-muted">Current plan: <strong>{subscription ? isPaid ? subscription.plan : "free" : "loading"}</strong> · Status: <strong>{subscription?.status || "loading"}</strong>
      {subscription?.paidThrough && <> · Paid through {new Date(subscription.paidThrough).toLocaleDateString()}</>}
    </p>
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 16, maxWidth: 900 }}>
      {plans.map((plan) => <article className="card" key={plan.id}>
        <div className="card-title">{plan.name}</div>
        <h2 style={{ margin: "20px 0 8px" }}>₹{plan.price}<small className="text-muted"> / month</small></h2>
        <ul>{(benefits[plan.id] || []).map((feature) => <li key={feature}>{feature}</li>)}</ul>
        <p className="text-xs text-muted">Renews monthly at ₹{plan.price} until you cancel. You can stop future renewals from this page.</p>
        <button className="btn btn-primary" disabled={busy || Boolean(awaitingCharge) || !acceptedTerms || !plan.checkoutAvailable || !subscription || isPaid || (open && (subscription.status !== "created" || subscription.plan !== plan.id))} onClick={() => subscribe(plan)}>
          {busy ? "Opening checkout…" : subscription?.plan === plan.id && isPaid ? "Current plan" : `Subscribe to ${plan.name}`}
        </button>
        {!plan.checkoutAvailable && <p className="text-xs text-muted">Checkout is being configured for this plan.</p>}
      </article>)}
    </div>
    <label style={{ display: "flex", alignItems: "flex-start", gap: 10, marginTop: 18, maxWidth: 900 }}>
      <input type="checkbox" checked={acceptedTerms} onChange={(event) => setAcceptedTerms(event.target.checked)} />
      <span className="text-xs text-muted">I authorize monthly recurring payments for the selected plan until I cancel. The amount is shown above. I understand I can stop future renewals here; access remains until the paid period ends. Applications are prepared for my review and submitted by me on the employer’s site.</span>
    </label>
    {open && !subscription?.cancelAtPeriodEnd && <button className="btn btn-outline" disabled={busy || Boolean(awaitingCharge)} style={{ marginTop: 16 }} onClick={cancel}>{isPaid ? "Cancel future renewals" : "Cancel pending subscription"}</button>}
    {subscription?.cancelAtPeriodEnd && <p className="text-xs text-muted">Future renewal is cancelled. Access ends on {subscription.paidThrough ? new Date(subscription.paidThrough).toLocaleDateString() : "the recorded paid-through date"}.</p>}
  </section>;
}
