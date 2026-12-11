# Housecall Pro call review

Download the recording in Housecall Pro under **Inbox → Calls → Voice Call Log**. In DAPL, open **Admin → Housecall Pro call review**. Upload an MP3, M4A, MP4, WAV, WebM or OGG file up to 24 MB. Supabase stores the recording in a private bucket. OpenAI receives the audio for transcription and draft extraction.

## Setup

1. Apply [housecall-voice.sql](../supabase/housecall-voice.sql) to the CRM Supabase project.
2. Set `OPENAI_API_KEY` and `HOUSECALL_PRO_API_KEY` as server-side deployment secrets. The Housecall Pro key needs full access to create customers, service addresses and jobs. The existing `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are also required.
3. Deploy DAPL. From **Admin → CRM users**, the owner can enable **Housecall Pro call review** for each employee. Sign in as the owner or as an employee with access. Check that a test recording results in a Job with the correct customer, address, technician, schedule and notes.

## Paste from ChatGPT

Use **Paste from ChatGPT** to create a draft from an existing transcript or a ChatGPT response. Plain text is kept under **Transcript** for manual review. Use **Prompt for ChatGPT** to request JSON and fill the draft fields automatically. The paste workflow does not use the OpenAI API key. Housecall Pro lookup, conflict checks and Job approval still use the Housecall Pro API key.

## Dispatch

Review the transcript and correct the draft. Select the Housecall Pro employee and verify the technician's DAPL name. Search for the customer by phone or name and select the service address. If needed, select the option to create a new customer or service address on approval.

**Check availability** saves the draft and shows overlaps with DAPL invoice bookings, DAPL manual dispatch jobs and scheduled Housecall Pro jobs. Enter times in Eastern time. A DAPL booking with an exact start and no end or service window occupies two hours for this check. The check also flags DAPL bookings with unspecified times.

**Approve and create job** checks availability again. If the technician can handle the listed overlapping jobs, use **Confirm overlaps and create job**. DAPL asks for another confirmation if a new overlap appears and saves the confirmed overlaps with the returned Job ID. If Housecall Pro leaves an external write unconfirmed, DAPL locks the draft and shows **Awaiting HCP verification**. Verify the customer, address and Job in Housecall Pro before a database administrator reconciles the draft and releases the lock.

## HCP Voice recording access

The public webhook list does not include a call-ended or recording-ready event. Housecall Pro documents manual downloads. Account-specific availability requires a signed-in session or confirmation from Housecall Pro.

- [Housecall Pro available webhook events](https://help.housecallpro.com/en/articles/5683520-how-to-enable-webhooks)
- [Housecall Pro Voice Call Log](https://help.housecallpro.com/en/articles/8345671-voice-overview-page-call-log-guide)
- [Housecall Pro API key access](https://help.housecallpro.com/en/articles/8505035-api-overview)

## Send drafts directly from a private GPT

1. Generate a dedicated token in PowerShell. This copies the token to your clipboard without printing it.

   ```powershell
   node -e "process.stdout.write(require('node:crypto').randomBytes(32).toString('hex'))" | Set-Clipboard
   ```

2. In the Vercel project **dapl-site**, save it as the **Sensitive** Production variable `CHATGPT_DAPL_DRAFT_TOKEN` and redeploy the latest successful Production release.
3. In [the GPT editor](https://chatgpt.com/gpts/editor), create a GPT with visibility **Only me** to start. In **Configure → Actions**, add an action, select **API Key → Bearer** and paste the same token. Import the [DAPL action schema](https://www.daplappliance.com/dapl-chatgpt-action.json). For a team, share the GPT only with authorized staff through the workspace's sharing controls.
4. Add these instructions to the GPT.

   > You prepare call drafts for DAPL Appliance Repair. When a staff member asks you to send a call to DAPL, transcribe the recording if the chat can access its audio. If audio is unavailable, ask for the transcript. Keep the complete transcript, omit payment credentials, and extract only details the caller explicitly gave. Leave uncertain fields empty. Keep relative dates in notes. Use Eastern time for confirmed appointment windows. Call submitDaplCallDraft with the transcript and suggested fields. Include the Housecall Pro call ID as source_reference only if the staff member provided it. On retry, preserve the same transcript and call ID. Return the review link from DAPL and say that the dispatcher must review the draft before any job is created.

5. In GPT Preview, send a synthetic transcript with a unique test reference. Confirm that the returned link opens the draft in DAPL. Retry the same submission and confirm it returns the same draft ID. Review and approve any actual booking from the DAPL page.

This Action uses the DAPL token. It can submit drafts and return a review link for the submitted draft. DAPL does not grant the token permissions to read the queue, assign technicians, access Housecall Pro, or approve jobs. Rotate the DAPL token by replacing it in Vercel, redeploying, and updating the Action's authentication.
