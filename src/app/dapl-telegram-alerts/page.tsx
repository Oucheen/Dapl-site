import type { Metadata } from "next";
import Link from "next/link";
import { InformationPage, InformationSection } from "@/components/sections/information-page";

const title = "DAPL Telegram Alerts | DAPL Appliance Repair";
const description =
  "Learn how DAPL Appliance Repair uses its internal notification system and Google API Services to manage service inquiries and customer communications.";
const path = "/dapl-telegram-alerts";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: path },
  openGraph: {
    title,
    description,
    url: path,
    type: "website",
    locale: "en_US",
    siteName: "DAPL Appliance Repair",
  },
};

export default function DaplTelegramAlertsPage() {
  return (
    <InformationPage
      label="DAPL Telegram Alerts"
      path={path}
      eyebrow="Internal Business Notification System"
      heading="DAPL Telegram Alerts"
      introduction="DAPL Telegram Alerts is an internal business notification application operated by DAPL Honcharos Appliance Service Corp., doing business as DAPL Appliance Repair."
    >
      <InformationSection title="About the Application">
        <p>
          The application connects to our authorized business Gmail account through Google API
          Services to identify incoming Google Local Services Ads notifications and deliver
          relevant alerts to our private Telegram channel.
        </p>
      </InformationSection>

      <InformationSection title="How It Works">
        <p>The application helps our dispatch team monitor:</p>
        <ul className="list-disc space-y-1 pl-6">
          <li>Incoming customer calls.</li>
          <li>New appliance repair requests.</li>
          <li>Customer messages and follow-up communications.</li>
          <li>Service inquiries requiring timely attention.</li>
        </ul>
      </InformationSection>

      <InformationSection title="Google API Integration">
        <p>
          The application uses the Gmail API and Google Cloud Pub/Sub to receive mailbox change
          notifications and retrieve relevant business communications.
        </p>
        <p>
          Relevant notification information is processed and delivered to authorized personnel
          through a private Telegram notification channel to support timely responses and service
          coordination.
        </p>
      </InformationSection>

      <InformationSection title="Who Can Use This Application">
        <p>
          DAPL Telegram Alerts is intended exclusively for authorized DAPL Appliance Repair personnel.
        </p>
        <p>
          Customers are not required to register, install software, or provide access to their
          personal Google accounts.
        </p>
      </InformationSection>

      <InformationSection title="Privacy and Data Protection">
        <p>
          Information obtained through Google APIs is used solely for operational notification
          and customer service purposes.
        </p>
        <p>
          We do not sell Google user data or use it for advertising or artificial intelligence
          model training.
        </p>
        <p>
          Our use and transfer of information received from Google APIs will adhere to the{" "}
          <a href="https://developers.google.com/terms/api-services-user-data-policy">
            Google API Services User Data Policy
          </a>
          , including the Limited Use requirements.
        </p>
        <p>
          For more information about how we process and protect information, please review our{" "}
          <Link href="/privacy-policy">Privacy Policy</Link> and{" "}
          <Link href="/terms-and-conditions">Terms and Conditions</Link>.
        </p>
      </InformationSection>

      <InformationSection title="Contact Information">
        <address className="space-y-2 not-italic">
          <p className="font-semibold text-foreground">DAPL Appliance Repair</p>
          <p>Operated by DAPL Honcharos Appliance Service Corp.</p>
          <p>
            Email: <a href="mailto:dapl.appliance.repair@gmail.com">dapl.appliance.repair@gmail.com</a>
            <br />
            Phone: <a href="tel:+19803936588">(980) 393-6588</a>
          </p>
        </address>
      </InformationSection>
    </InformationPage>
  );
}
