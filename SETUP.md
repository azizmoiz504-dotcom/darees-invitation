# Setting up the Darees invitation

Until step 3 is done, the site is a demo: replies stay in one browser only, and the host key is `demo`. Do not send real invitations before then.

## 1. Make the guest list (once)

1. Open [sheets.new](https://sheets.new) and name the sheet "Darees". Keep it private.
2. Choose **Extensions > Apps Script**.
3. Delete what is there, paste in everything from `Code.gs`, and press **Save**.
4. Choose **setup** at the top and press **Run**. Google asks for permission: check that it is your own project, then allow it.
5. Go back to the sheet. Your **host key** is in the "Settings" tab. Share it only with the hosts.

## 2. Turn it on

1. In Apps Script choose **Deploy > New deployment**, then the gear, then **Web app**.
2. Set **Execute as** to **Me** and **Who has access** to **Anyone**.
3. Press **Deploy** and copy the link that ends in `/exec`.

"Anyone" lets guests reply without signing in. Each guest link shows only that guest. The full list needs the host key.

## 3. Connect the website

1. Open `config.js` and paste the link between the quote marks after `apiUrl:`.
2. Save and upload the file to GitHub.
3. Open `host.html` on your site and enter the host key.
4. Add yourself as a guest, open your link, and send a reply. It should appear in the sheet.

## Changing the details

Edit `config.js`: date, time, place, map link and WhatsApp message. Notes in the file show how to write each one. Blank details show "Details coming soon". Guest links stay the same, so there is no need to send them again.

## Good to know

- WhatsApp opens with the message ready. You press send yourself, one guest at a time.
- The page marks a guest as sent when WhatsApp opens. If you did not send it, choose **Edit** and untick "Invitation sent".
- If the host key gets out, run **changeHostKey** in Apps Script. A new key appears in "Settings".
- If you change `Code.gs`, use **Deploy > Manage deployments > Edit > New version**. This keeps the same link.
- Never put guest names, phone numbers or the host key in the website files. They are public.
