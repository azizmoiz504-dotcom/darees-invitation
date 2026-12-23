/*
  DAREES: the only file you need to edit to change the details.
  Keep the "quote marks" and the commas exactly as they are.
  Anything left blank ("") shows "Details coming soon" on the invitation.

  This file is PUBLIC. Never put guest names, phone numbers or the host key here.
*/
window.DAREES = {
  // The web app link from Google Apps Script (ends in /exec). See SETUP.md.
  // While this is blank the site runs as a demo and nothing is saved online.
  apiUrl: "",

  // The address of this website, ending in a slash. If left blank, it is worked out for you.
  siteUrl: "https://azizmoiz504-dotcom.github.io/darees-invitation/",

  hosts: ["Mustafa Nakhuda", "Abbas Bhikapurwala", "Huzaifa Rampurwala"],

  event: {
    date: "",     // Year-month-day (YYYY-MM-DD)
    time: "",     // Start, 24-hour Dubai time (HH:MM). 7:30 in the evening is 19:30
    endTime: "",  // Finish, written the same way. Optional
    hijri: "",    // Hijri date, written exactly as you want it shown. Optional
    venue: "",    // Name and address of the place
    mapUrl: ""    // Google Maps link for the place. Optional
  },

  audio: {
    youtubeId: "_SFJaart6Zs",  // The part after "v=" in a YouTube link
    file: ""                   // Or an audio file in this website. Optional
  },

  // The WhatsApp message. {name} and {link} are filled in for each guest. \n starts a new line.
  whatsappMessage:
    "Salaam {name},\n\n" +
    "With great happiness, we warmly invite you to our Darees.\n\n" +
    "Please open your invitation and let us know if you can join us:\n{link}\n\n" +
    "With warm regards,\n" +
    "Mustafa Nakhuda, Abbas Bhikapurwala and Huzaifa Rampurwala"
};
