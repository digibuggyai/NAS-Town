import { Link } from 'react-router';
import PageHero from '../components/PageHero.jsx';
import Seo from '../components/Seo.jsx';
import { digibuggy } from '../data/site.js';
import { parentCompany } from '../config/siteContent.js';

const UPDATED = '29 December 2026';
const company = parentCompany.legalName;

function Contact() {
  return (
    <p>
      {company}, {digibuggy.address}. Email <a href={`mailto:${digibuggy.email}`} className="link">{digibuggy.email}</a>, phone{' '}
      <a href={digibuggy.telHref} className="link">{digibuggy.whatsapp}</a>.
    </p>
  );
}

const PRIVACY = [
  ['Who we are', <>
    <p>NASTOWN (nastown.com) is run by {company} (“we”, “us”). This policy explains what personal data we collect through this website, why, and the choices you have. It is written to meet India’s Digital Personal Data Protection Act, 2023.</p>
  </>],
  ['What we collect', <>
    <p>We only collect what you type into our forms and chat:</p>
    <ul>
      <li><strong>Enquiry and quotation forms</strong> (contact, rental, service, configurator, talk to an expert): your name, email, phone number, and optionally your company, city and message, plus the NAS configuration you built.</li>
      <li><strong>Coupon requests:</strong> your name, email and optionally your company, phone and message. We issue one coupon per email address.</li>
      <li><strong>Reviews:</strong> your name, rating, review text and optionally your email, city, role and product. Your email is never shown publicly.</li>
      <li><strong>Chat assistant:</strong> the messages you type. We do not save them on our servers; your browser keeps the chat until you close the tab. Please do not share personal details in the chat.</li>
    </ul>
    <p>We do not use analytics, advertising trackers or tracking cookies on this website.</p>
  </>],
  ['How we use it', <>
    <ul>
      <li>To reply to your enquiry, prepare your quotation and call or email you about it.</li>
      <li>To email you your quotation or coupon, and to tell our sales team about your request.</li>
      <li>To show approved reviews on the website (without your email).</li>
      <li>To keep the website secure, for example by limiting repeated form submissions.</li>
    </ul>
    <p>We do not sell your data or use it for advertising.</p>
  </>],
  ['Who we share it with', <>
    <p>Only with the service providers that run the website for us, and only as needed: our hosting and database providers, and our email delivery provider, which sends quotation and coupon emails. Messages you send to our chat assistant are processed by OpenAI to write the reply, together with a coded identifier that helps prevent misuse. When you tap a WhatsApp link, your conversation happens on WhatsApp under its own privacy policy. Instagram posts shown on our site are loaded from Instagram.</p>
    <p>We may disclose data if the law requires it.</p>
  </>],
  ['How long we keep it', <>
    <p>We keep enquiries, quotations and coupons for as long as needed to serve you and to keep business and tax records, and then delete them.</p>
  </>],
  ['Your rights', <>
    <p>You can ask us to see, correct or delete your personal data, or withdraw your consent, by writing to us at the contact details below. We will reply within a reasonable time. If you are not satisfied, you may complain to the Data Protection Board of India.</p>
  </>],
  ['Security', <>
    <p>Our website uses encrypted connections (HTTPS), and access to customer data is limited to our staff, each protected by two-step sign-in.</p>
  </>],
  ['Contact and grievance officer', <Contact key="c" />],
];

const TERMS = [
  ['About these terms', <>
    <p>These terms apply to your use of nastown.com, run by {company}. By using the website you agree to them.</p>
  </>],
  ['Prices and estimates', <>
    <ul>
      <li>Prices on the website are in Indian Rupees and include GST.</li>
      <li>Estimates from the configurator, finder and calculators are guides, not offers. Your order is confirmed only by a formal quotation from us.</li>
      <li>Prices and stock can change. We confirm both in your formal quotation.</li>
    </ul>
  </>],
  ['Coupons', <>
    <p>Coupons are limited to one per customer, are applied to a formal quotation, and cannot be combined with other offers. We may decline coupons used in a way that breaks these conditions.</p>
  </>],
  ['Products, installation and warranty', <>
    <ul>
      <li>Hardware carries the manufacturer’s warranty, on the manufacturer’s terms.</li>
      <li>On-site installation is available in Delhi NCR only.</li>
      <li>The specifications we show come from the manufacturers. Product photos are for illustration.</li>
    </ul>
  </>],
  ['Using the website', <>
    <p>Please don’t misuse the website: no automated scraping of prices, attempts to break its security, or false information in forms. Content and design on this website belong to {company} or its licensors.</p>
  </>],
  ['Liability', <>
    <p>We work to keep the website accurate and available but cannot guarantee it is always error-free. Nothing in these terms limits rights you have under Indian consumer law.</p>
  </>],
  ['Law', <>
    <p>These terms are governed by the laws of India, and courts in New Delhi have jurisdiction.</p>
  </>],
  ['Contact', <Contact key="c" />],
];

function LegalPage({ kind }) {
  const privacy = kind === 'privacy';
  const title = privacy ? 'Privacy Policy' : 'Terms & Conditions';
  const sections = privacy ? PRIVACY : TERMS;
  return (
    <>
      <Seo />
      <PageHero eyebrow={`Last updated ${UPDATED}`} title={title} intro={privacy ? 'What we collect when you use NASTOWN, why we collect it, and your rights.' : 'The terms for using nastown.com, our prices, estimates and coupons.'} />
      <article className="prose-blog mx-auto max-w-3xl px-4 pb-24 sm:px-6">
        {sections.map(([heading, body]) => (
          <section key={heading}>
            <h2>{heading}</h2>
            {body}
          </section>
        ))}
        <p className="mt-10 text-sm text-muted">
          See also our <Link to={privacy ? '/terms' : '/privacy'} className="link">{privacy ? 'Terms & Conditions' : 'Privacy Policy'}</Link>.
        </p>
      </article>
    </>
  );
}

export const PrivacyPolicy = () => <LegalPage kind="privacy" />;
export const Terms = () => <LegalPage kind="terms" />;
