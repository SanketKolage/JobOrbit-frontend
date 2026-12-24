import { useEffect, useState, useRef } from "react";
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
  const [cycles,setCycles] = useState(120);
  const [policyVersion, setPolicyVersion] = useState("");
  const [subscription, setSubscription] = useState(null);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [busy, setBusy] = useState("");
  const [months, setMonths] = useState(1);
  const lock = useRef(false);
  function release() { lock.current = false; setBusy(""); }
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
    setError("");
    const [plansResult, subscriptionResult] = await Promise.allSettled([getPlans(), getSubscription()]);
    if (plansResult.status === "fulfilled") {
      setPlans(plansResult.value.data.mode === "test" ? plansResult.value.data.plans.filter((item) => item.id !== "free") : []);
      setTestMode(plansResult.value.data.mode !== "live");
      setCycles(plansResult.value.data.maxMonthlyCharges || 120);
      setPolicyVersion(plansResult.value.data.policyVersion || "");
    } else {
      setPlans([
        { id: "premium", name: "Job Orbit Premium", price: 149, currency: "INR", interval: "month", checkoutAvailable: false },
        { id: "pro", name: "Job Orbit Pro", price: 249, currency: "INR", interval: "month", checkoutAvailable: false },
      ]);
      setError("Billing is temporarily unavailable. Please try again shortly.");
    }
    if (subscriptionResult.status === "fulfilled") {
      const current = subscriptionResult.value.data.subscription;
      setSubscription(current);
      if(current.status === "created" && (current.months || 0)!==months) { setMonths(current.months || 0); setAcceptedTerms(false); }
    }
    else { setSubscription(null); setError("Could not load your subscription. Please refresh."); }
  }
  useEffect(() => { refresh().catch((err) => setError(err.response?.data?.message || "Could not load billing details.")); }, []);

  async function subscribe(plan) {
    if (!canBuy || lock.current) return;
    lock.current = true;
    setBusy(plan.id); setError(""); setNotice("");
    try {
      const loaded = months || await loadRazorpay();
      if (!loaded) throw new Error("Razorpay Checkout could not load. Please check your connection and retry.");
      const { data } = await createSubscriptionCheckout({ plan: plan.id, months, acceptedTerms, policyVersion });
      if (months) {
        if (!data.paymentUrl) throw new Error("Payment link unavailable. Refresh your billing status.");
        window.location.assign(data.paymentUrl);
        return;
      }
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
          finally { release(); }
        },
        modal: { ondismiss: () => { release(); refresh(); } },
      });
      checkout.on("payment.failed", (response) => { setError(response.error?.description || "Payment failed. Please try again."); });
      checkout.open();
    } catch (err) { setError(err.response?.data?.message || err.message || "Checkout could not start."); release(); }
  }

  async function cancel() {
    if (!window.confirm(!isPaid ? "Cancel this pending checkout?" : "Stop future renewals at the end of your current paid month? Your access will continue until that date.")) return;
    setBusy("cancel"); setError("");
    try { const result = await cancelSubscription(); setNotice(result.data.message); await refresh(); }
    catch (err) { setError(err.response?.data?.message || "Cancellation failed."); }
    finally { release(); }
  }

  const isPaid = ["premium", "pro"].includes(subscription?.plan) && subscription?.paidThrough && new Date(subscription.paidThrough) > new Date();
  const open = (subscription?.linkId || subscription?.providerSubscriptionId) && !["cancelled","completed","expired","inactive"].includes(subscription.status);
  const canBuy = testMode && plans.some(p => p.checkoutAvailable);
  const locked = !!busy || !!awaitingCharge;
  useEffect(() => {
    function resume() { release(); setAcceptedTerms(false); refresh(); }
    function restored(e) { if (e.persisted) resume(); }
    window.addEventListener("pageshow", restored);
    return () => window.removeEventListener("pageshow", restored);
  }, []);
  useEffect(() => {
    if (!subscription?.linkId || subscription.status !== "created") return;
    let count = 0;
    const timer = setInterval(() => {
      if (++count >= 6) clearInterval(timer);
      refresh();
    }, 10000);
    return () => clearInterval(timer);
  }, [subscription?.linkId, subscription?.status]);
  return <section>
    {canBuy && <p role="status">Test checkout only. No real payment will be collected.</p>}
    <button className="btn btn-outline btn-sm" onClick={refresh} disabled={locked}>Refresh status</button>
    <header className="page-header"><div className="page-title">Plan & billing</div><div className="page-sub">{canBuy ? "Choose how long you want access." : "New purchases are paused. Your free access continues. Please do not use old payment links."}</div></header>
    {notice && <div className="alert alert-success">{notice}</div>}{error && <div className="alert alert-error">{error}</div>}
    <p className="text-xs text-muted">Current plan: <strong>{subscription ? isPaid ? subscription.plan : "free" : "loading"}</strong> · Status: <strong>{isPaid && subscription.months ? "active · prepaid" : subscription?.status || "loading"}</strong>
      {subscription?.paidThrough && <> · Current period ends {new Date(subscription.paidThrough).toLocaleString("en-IN",{dateStyle:"medium",timeStyle:"short"})}</>}
    </p>
    {canBuy && !isPaid && <fieldset disabled={locked || !!open} style={{border:0,padding:0,margin:"22px 0",display:"flex",gap:12,flexWrap:"wrap"}}>
      <legend style={{marginBottom:12,fontWeight:600}}>Billing options</legend>
      {[[1,"1 month · pay once"],[2,"2 months · pay once"],[0,"Monthly auto-pay"]].map(([value,label]) =>
        <label key={value} className={months===value?"btn btn-primary":"btn btn-outline"}>
          <input type="radio" name="duration" checked={months===value} onChange={()=>{setMonths(value);setAcceptedTerms(false);setNotice("");}} /> {label}
        </label>)}
    </fieldset>}
    {isPaid && <p>{subscription.months ? `Paid ₹${subscription.amountPaise/100} once for ${subscription.months} ${subscription.months===1?"month":"months"}. No auto-renewal.` : subscription.cancelAtPeriodEnd ? "Auto-pay stopped." : "Monthly subscription."}</p>}
    <p style={{margin:"14px 0",fontSize:14,lineHeight:1.6,overflowWrap:"anywhere"}}>
      Refund requests are reviewed individually. <a href="#/help" style={{color:"#93c5fd",textDecoration:"underline"}}>Payment, cancellation and privacy details</a>
      {" · "}<a href="mailto:sanketkolage777@gmail.com" style={{color:"#93c5fd",textDecoration:"underline"}}>sanketkolage777@gmail.com</a>
    </p>
    {canBuy && !isPaid && <label style={{display:"flex",gap:10,alignItems:"center",marginBottom:20}}>
      <input type="checkbox" disabled={locked} checked={acceptedTerms} onChange={e=>setAcceptedTerms(e.target.checked)} />
      {months ? "I agree to one payment for the selected period. There is no automatic renewal." : `I authorize up to ${cycles} monthly charges at the selected price. I can stop future renewals here at any time.`}
    </label>}
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(260px, 100%), 1fr))", gap: 16, maxWidth: 900 }}>
      {canBuy && plans.map((plan) => <article className="card" key={plan.id}>
        <div className="card-title">{plan.name}</div>
        <h2 style={{ margin: "20px 0 8px" }}>₹{plan.price*(isPaid ? 1 : months || 1)}<small className="text-muted">{isPaid || !months ? " / month" : months===1 ? " for 1 month" : " for 2 months"}</small></h2>
        <ul>{(benefits[plan.id] || []).map((feature) => <li key={feature}>{feature}</li>)}</ul>
        <p className="text-xs text-muted">{!isPaid && (months ? "Pay once. Access ends automatically." : `₹${plan.price} each month for up to ${cycles} payments. Cancel anytime.`)}</p>
        <button className="btn btn-primary" disabled={locked || !acceptedTerms || !plan.checkoutAvailable || !subscription || isPaid || (open && (subscription.status !== "created" || subscription.plan !== plan.id))} onClick={() => subscribe(plan)}>
          {busy === plan.id ? "Opening checkout…" : isPaid ? subscription.plan === plan.id ? "Current plan" : "Available after expiry" : open && subscription.plan===plan.id ? "Resume checkout" : months ? `Pay ₹${plan.price*months} once` : `Subscribe to ${plan.name}`}
        </button>
        {!plan.checkoutAvailable && <p className="text-xs text-muted">Checkout is being configured for this plan.</p>}
      </article>)}
    </div>
    <p style={{marginTop:16}}>Review prepared applications and submit them on the employer’s site.</p>
    {open && !subscription?.cancelAtPeriodEnd && <button className="btn btn-outline" disabled={locked} style={{ marginTop: 16 }} onClick={cancel}>{isPaid ? "Cancel future renewals" : "Cancel pending checkout"}</button>}
    {subscription?.cancelAtPeriodEnd && <p className="text-xs text-muted">Future renewal is cancelled. Access ends on {subscription.paidThrough ? new Date(subscription.paidThrough).toLocaleDateString() : "the recorded paid-through date"}.</p>}
  </section>;
}
