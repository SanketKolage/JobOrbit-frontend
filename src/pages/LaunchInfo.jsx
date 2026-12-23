import "./launchInfo.css";

export default function LaunchInfo() {
  return <section className="orbit-intro" aria-labelledby="orbit-heading">
    <p className="orbit-kicker">JOB ORBIT</p>
    <h1 id="orbit-heading">Find your next role.<br/><span>Track every application.</span></h1>
    <p>Search openings, compare each role with your résumé and keep your applications in one place. Start free without a card.</p>
    <div className="orbit-options">
      <article><h2>Premium</h2><strong>₹149 <small>/ month</small></strong>
        <p>Get job alerts based on your profile, preferred roles and location.</p>
        <p>Two months prepaid • ₹298</p>
      </article>
      <article><h2>Pro</h2><strong>₹249 <small>/ month</small></strong>
        <p>Add AI cover letters, résumé suggestions and application drafts for review.</p>
        <p>Two months prepaid • ₹498</p>
      </article>
    </div>
    <details>
      <summary>Payments, access and cancellation</summary>
      <p>Choose one or two months prepaid, or opt in to monthly auto-pay. Razorpay processes payments. Access starts after payment confirmation. Prepaid access ends automatically.</p>
      <p>To stop future renewals, open Plan &amp; billing and select Cancel future renewals. You keep access until your paid period ends. If a payment is pending, refresh your billing status before paying again.</p>
    </details>
    <details>
      <summary>Job alerts and application review</summary>
      <p>Enable alerts in Profile. The service checks for matches about every six hours while running. Checks may be delayed when the service sleeps. With Pro, opt in to prepare up to five new matches per check.</p>
      <p>Review AI suggestions for accuracy. You choose when to send email or submit on the employer’s site. Job Orbit cannot guarantee interviews or offers.</p>
    </details>
    <details>
      <summary>How your data is used</summary>
      <p>Job Orbit stores your profile, uploaded résumé, application history and billing status. Search terms and location go to JSearch. Résumé text and job details may be processed by external AI providers through OpenRouter. Remove sensitive details before uploading.</p>
      <p>Brevo delivers account emails and the applications you choose to send. Sending an application shares your message and résumé with the recipient you enter. You can delete uploaded résumés in Resume and turn off alerts in Profile.</p>
    </details>
  </section>;
}
