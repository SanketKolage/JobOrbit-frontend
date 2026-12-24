import "./launchInfo.css";

export default function LaunchInfo({ expanded = false }) {
  return <section className="orbit-intro" aria-labelledby="orbit-heading">
    <p className="orbit-kicker">JOB ORBIT</p>
    <h1 id="orbit-heading">Find your next role.<br/><span>Track every application.</span></h1>
    <p>Search openings, compare each role with your résumé and keep your applications in one place. Start free without a card.</p>
    <p><strong>New paid plans are paused.</strong> You can keep using Job Orbit for free.</p>
    <details open={expanded}>
      <summary>Payments, access and cancellation</summary>
      <p>Existing customers can still manage their billing. Please do not pay using previously issued links. Prepaid access ends automatically.</p>
      <p>To stop future renewals, open Plan &amp; billing and select Cancel future renewals. You keep access until your paid period ends. If a payment is pending, refresh your billing status or contact support.</p>
    </details>
    <details open={expanded}>
      <summary>Refund requests</summary>
      <p>We review each refund request individually. Email us from your Job Orbit account address with your Razorpay payment ID, payment date and the reason for your request. We’ll reply by email. Cancelling auto-pay stops future renewals and does not automatically issue a refund.</p>
    </details>
    <details open={expanded}>
      <summary>Job alerts and application review</summary>
      <p>Enable alerts in Profile. The service checks for matches about every six hours while running. Checks may be delayed when the service sleeps. With Pro, opt in to prepare up to five new matches per check.</p>
      <p>Review AI suggestions for accuracy. You choose when to send email or submit on the employer’s site. Job Orbit cannot guarantee interviews or offers.</p>
    </details>
    <details open={expanded}>
      <summary>How your data is used</summary>
      <p>Job Orbit stores your profile, uploaded résumé, application history and billing status. Search terms and location go to JSearch. Résumé text and job details may be processed by external AI providers through OpenRouter. Remove sensitive details before uploading.</p>
      <p>Brevo delivers account emails and the applications you choose to send. Sending an application shares your message and résumé with the recipient you enter. You can delete uploaded résumés in Resume and turn off alerts in Profile.</p>
    </details>
    <footer className="orbit-contact">
      <strong>Job Orbit support</strong>
      <p>For billing, refunds, account help or privacy requests, email <a href="mailto:sanketkolage777@gmail.com">sanketkolage777@gmail.com</a>.</p>
      <p>Never send passwords, OTPs, card details or UPI PINs.</p>
    </footer>
  </section>;
}
