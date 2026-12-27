import { socialMetadata } from "@/lib/public-seo";
import type { Metadata } from "next";
import Link from "next/link";
import { InformationPage, InformationSection } from "@/components/sections/information-page";

export const metadata: Metadata = {
  title: "Privacy Policy | DAPL Appliance Repair",
  description:
    "Privacy policy for DAPL Appliance Repair, including how we handle contact form submissions, analytics, cookies, and communication data.",
  alternates: {
    canonical: "/privacy-policy",
  },
  ...socialMetadata({
    title: "Privacy Policy | DAPL Appliance Repair",
    description:
      "Learn how DAPL Appliance Repair uses contact information, analytics, cookies, and communication data on this website.",
    url: "/privacy-policy",
  }),
};

function GoogleApiDisclosure() {
  return (
    <>
      <p>
        DAPL Appliance Repair uses an internal application called{" "}
        <Link href="/dapl-telegram-alerts">DAPL Telegram Alerts</Link> to help our dispatch team
        receive timely notifications about incoming calls, service requests, and customer messages
        generated through Google Local Services Ads.
      </p>
      <p>
        The application uses the Gmail API to access our authorized business email account,
        identify relevant notifications, and extract information necessary to manage customer
        inquiries.
      </p>

      <h3>Data Access and Usage</h3>
      <p>Depending on the information available in the notification, the application may process:</p>
      <ul className="list-disc space-y-1 pl-6">
        <li>Customer names and contact information.</li>
        <li>Service locations and appliance details.</li>
        <li>Customer messages and repair requests.</li>
        <li>Call and message timestamps.</li>
        <li>Email metadata and message identifiers.</li>
      </ul>
      <p>
        This information is used solely to support customer communications, respond to service
        requests, and improve dispatch efficiency.
      </p>

      <h3>Data Sharing</h3>
      <p>
        Relevant notification information may be transmitted through the Telegram Bot API to a
        private notification channel intended for authorized DAPL Appliance Repair personnel.
      </p>
      <p>
        Information obtained through Google APIs is not sold, rented, used for advertising, or
        used to train artificial intelligence or machine learning models.
      </p>

      <h3>Data Storage and Retention</h3>
      <p>
        The application stores limited technical information, including message identifiers,
        synchronization history, timestamps, and configuration settings, to maintain reliable
        notification delivery and prevent duplicate notifications.
      </p>
      <p>
        Original emails remain in our business Gmail account. Notification content may also be
        retained in our private Telegram channel for operational purposes. Information is retained
        only as long as reasonably necessary for business operations and applicable legal obligations.
      </p>

      <h3>Data Protection</h3>
      <p>
        We use access controls, restricted administrative permissions, and encrypted connections
        to help protect information processed by our internal notification system.
      </p>

      <h3>Data Management and Deletion</h3>
      <p>
        Customers may request access to, correction of, or deletion of their personal information
        by contacting us at{" "}
        <a href="mailto:dapl.appliance.repair@gmail.com">dapl.appliance.repair@gmail.com</a>,
        subject to applicable legal and operational requirements.
      </p>
      <p>
        Authorized Google account users may revoke the application’s access at any time through
        their <a href="https://myaccount.google.com/connections">Google Account permissions settings</a>.
      </p>

      <h3>Google API Limited Use Disclosure</h3>
      <p>
        DAPL Telegram Alerts’ use and transfer of information received from Google APIs will
        adhere to the{" "}
        <a href="https://developers.google.com/terms/api-services-user-data-policy">
          Google API Services User Data Policy
        </a>
        , including the Limited Use requirements, and the{" "}
        <a href="https://developers.google.com/workspace/workspace-api-user-data-developer-policy">
          Google Workspace API User Data and Developer Policy
        </a>.
      </p>
    </>
  );
}

const sections = [
  {
    title: "Business identity",
    body: [
      "DAPL Appliance Repair is the public-facing service name used on this website and in customer communications. DAPL Appliance Repair is operated by DAPL Honcharos Appliance Service Corp.",
    ],
  },
  {
    title: "Information we collect",
    body: [
      "When you contact us through this website, we may collect information you provide directly, including your name, phone number, email address, service address, appliance details, preferred service date, and message contents.",
      "We also collect limited website usage information through analytics and tag-management tools to understand how visitors use the site and how service requests are submitted.",
    ],
  },
  {
    title: "How we use information",
    body: [
      "We use the information you submit to respond to service requests, schedule appointments, follow up about appliance repair inquiries, and provide customer support.",
      "We also use website analytics information to measure traffic, understand which pages are used most often, and improve the performance of our website and lead forms.",
    ],
  },
  {
    title: "Cookies and analytics",
    body: [
      "This website uses cookies and similar technologies for analytics, website measurement, and performance reporting. These tools may include Google Analytics and Google Tag Manager.",
      "We use analytics data to understand page visits, form activity, phone-click activity, and other interactions that help us improve the site and evaluate advertising performance. We do not use this website to knowingly collect sensitive personal information beyond what you choose to send to us in a service inquiry.",
    ],
  },
  {
    title: "How leads and communications are handled",
    body: [
      "When you submit a service request, the information may be sent to our business email and internal notification channels, including Telegram notifications used for lead response and scheduling workflow.",
      "We use this information only to review, respond to, and manage repair requests and customer communications.",
      "If you opt in to service-related SMS messages by checking the SMS consent box on our website form or chat widget, or by otherwise requesting service-related text communication, we may use your mobile phone number to send messages about appliance repair requests, invoices, appointments, payment reminders, technician updates, and customer support. Message frequency varies based on your service activity. Message and data rates may apply. You can reply STOP to opt out or HELP for help.",
    ],
  },
  {
    title: "Google API Services and Internal Notifications",
    body: <GoogleApiDisclosure />,
  },
  {
    title: "Sharing of information",
    body: [
      "We do not sell your personal information in the ordinary course of our business. We may share information with service providers that help us operate the website, send communications, measure analytics, or process customer inquiries.",
      "Mobile phone numbers, text messaging opt-in data, and SMS consent information will not be shared, sold, rented, or transferred to third parties, affiliates, or lead generators for marketing or promotional purposes.",
      "If we use advertising or analytics providers, those providers may receive technical information such as browser, device, and interaction data in connection with website measurement and performance reporting.",
    ],
  },
  {
    title: "Your choices",
    body: [
      "You can choose not to submit a contact form and instead reach us directly by phone. You can also control cookies through your browser settings and available browser privacy controls.",
      "If you want us to update or delete information you previously submitted through this site, contact us using the email or phone number listed below.",
    ],
  },
  {
    title: "Data security",
    body: [
      "We use reasonable administrative and technical steps to protect the information submitted through this website. However, no online system can guarantee absolute security.",
    ],
  },
  {
    title: "Contact us",
    body: [
      "If you have privacy questions about this website or your submitted information, contact DAPL Appliance Repair at dapl.appliance.repair@gmail.com or call +1 (980) 393-6588.",
    ],
  },
];

export default function PrivacyPolicyPage() {
  return (
    <InformationPage
      label="Privacy Policy"
      path="/privacy-policy"
      eyebrow="Privacy Policy"
      heading="How we handle website and contact information"
      introduction="This policy explains what information DAPL Appliance Repair collects and processes through this website and our internal notification systems, how we use it, and how website analytics and communication tools support our repair-request workflow."
    >
      {sections.map(({ title, body }) => (
        <InformationSection key={title} title={title}>
          {Array.isArray(body) ? body.map((paragraph) => <p key={paragraph}>{paragraph}</p>) : body}
        </InformationSection>
      ))}

      <div className="mt-10 rounded-2xl border border-primary/10 bg-primary/5 px-5 py-4 text-sm leading-7 text-foreground/85">
        <p className="font-semibold text-primary">Last updated: December 22, 2026</p>
        <p className="mt-1">
          We may update this policy as the website, analytics setup, or communication
          workflows change.
        </p>
      </div>
    </InformationPage>
  );
}
