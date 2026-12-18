# Housecall Pro call review

Download the recording in Housecall Pro under **Inbox → Calls → Voice Call Log**. In DAPL, open **Admin → Housecall Pro call review**. Upload an MP3, M4A, MP4, WAV, WebM or OGG file up to 24 MB. Supabase stores the recording in a private bucket. OpenAI receives the audio for transcription and draft extraction.

## Setup

1. Apply [housecall-voice.sql](../supabase/housecall-voice.sql) to the CRM Supabase project.
2. Set `OPENAI_API_KEY` and `HOUSECALL_PRO_API_KEY` as server-side deployment secrets. The Housecall Pro key needs full access to create customers, service addresses and jobs. The existing `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are also required.
3. Deploy DAPL. From **Admin → CRM users**, the owner can enable **Housecall Pro call review** for each employee. Sign in as the owner or as an employee with access. Check that a test recording results in a Job with the correct customer, address, technician, schedule and notes.

## Paste from ChatGPT

Use **Paste from ChatGPT** to create a draft from an existing transcript or a ChatGPT response. Plain text is kept under **Transcript** for manual review. Use **Prompt for ChatGPT** to request JSON and fill the draft fields automatically. The paste workflow does not use the OpenAI API key. Housecall Pro lookup, conflict checks and Job approval still use the Housecall Pro API key.

## Dispatch

Open **Dispatch → Upload call recording** to upload and review a draft in the same window. Staff need **Housecall Pro call review** access.

Review the transcript and correct the draft. Select the Housecall Pro employee and verify the technician's DAPL name. Search for the customer by phone or name and select the service address. If needed, select the option to create a new customer or service address on approval.

**Check availability** saves the draft and shows overlaps with DAPL invoice bookings, DAPL manual dispatch jobs and scheduled Housecall Pro jobs. Enter times in Eastern time. A DAPL booking with an exact start and no end or service window occupies two hours for this check. The check also flags DAPL bookings with unspecified times.

In Dispatch, the availability check also estimates drive time from the technician's preceding job on the same date. It uses the previous job's scheduled end and compares the estimated arrival with both ends of the proposed window. To enable routing, enable [Google Maps Routes API](https://developers.google.com/maps/documentation/routes/cloud-setup) in a Google Cloud project with billing and set the server-side `GOOGLE_MAPS_ROUTES_API_KEY` in Vercel Production. Redeploy after adding the variable.

**Approve and create job** checks availability again. If the technician can handle the listed overlapping jobs, use **Confirm overlaps and create job**. DAPL asks for another confirmation if a new overlap appears and saves the confirmed overlaps with the returned Job ID. If Housecall Pro leaves an external write unconfirmed, DAPL locks the draft and shows **Awaiting HCP verification**. Verify the customer, address and Job in Housecall Pro before a database administrator reconciles the draft and releases the lock.

## HCP Voice recording access

The public webhook list does not include a call-ended or recording-ready event. Housecall Pro documents manual downloads. Account-specific availability requires a signed-in session or confirmation from Housecall Pro.

- [Housecall Pro available webhook events](https://help.housecallpro.com/en/articles/5683520-how-to-enable-webhooks)
- [Housecall Pro Voice Call Log](https://help.housecallpro.com/en/articles/8345671-voice-overview-page-call-log-guide)
- [Housecall Pro API key access](https://help.housecallpro.com/en/articles/8505035-api-overview)

## Send drafts directly from ChatGPT Plugins

1. Apply [chatgpt-draft-oauth.sql](../supabase/chatgpt-draft-oauth.sql) in the DAPL Supabase project. The CRM session secret already configured on the server signs the connection credentials.
2. In ChatGPT on the web, open **Plugins → Add → Add custom MCP server**. Name it **DAPL Call Drafts**, use `https://www.daplappliance.com/api/integrations/chatgpt/mcp` and select **OAuth**. Use the ChatGPT client metadata document (CIMD) if the editor offers a choice. Leave static client credentials blank.
3. Connect the plugin and sign in to a CRM account with **Housecall Pro call review** permission. On the DAPL consent screen, select **Allow draft submissions**. DAPL rechecks the user's current permissions whenever the plugin sends a draft. The connection may ask you to sign in again when its 24-hour access token expires.
4. In a chat with the plugin enabled, ask it to send one supplied transcript to DAPL for dispatcher review. If ChatGPT can access an attached recording, ask it to transcribe the recording first. For the first test, use a synthetic transcript. Open the returned link and verify the draft in DAPL.

The plugin has a single tool for submitting call drafts. Returning a review link does not expose the CRM queue or grant permission to create a job. The dispatcher reviews appointment details and approves the Job from the CRM.

The [OpenAPI schema](https://www.daplappliance.com/dapl-chatgpt-action.json) also supports an existing GPT Action where that feature remains available. Its REST endpoint requires an optional standalone `CHATGPT_DAPL_DRAFT_TOKEN` (64 hexadecimal characters) configured in Vercel and in the Action's Bearer authentication. The MCP plugin uses OAuth and does not need that token.
