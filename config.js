/*
  DAREES: the only file you need to edit to change the details.
  Keep the "quote marks" and the commas exactly as they are.
  The words on the card itself are in index.html. The date, time and place here are used for the calendar and map buttons.

  This file is PUBLIC. Never put guest names or phone numbers here.
*/
window.DAREES = {
  // The web app link from Google Apps Script (ends in /exec). See SETUP.md.
  apiUrl: "https://script.google.com/macros/s/AKfycbzngSZssNjj4nVFS6P22thEWmFAaNC4NEfMjRQi0hhHrgXptpnFShEPOlBGBWpVpJut/exec",
  // The address of this website, ending in a slash. If left blank, it is worked out for you.
  siteUrl: "https://azizmoiz504-dotcom.github.io/darees-invitation/",

  hosts: ["Mustafa Nakhuda", "Abbas Bhikapurwala", "Huzaifa Rampurwala", "Hamza Maimoon", "Mustafa Kagazwala"],

  event: {
    date: "2027-01-16",     // Year-month-day (YYYY-MM-DD)
    time: "19:15",     // Start, 24-hour Dubai time (HH:MM). 7:30 in the evening is 19:30
    endTime: "",  // Finish, written the same way. Optional
    hijri: "٩ مي شهر شعبان الكريم (١٠ مي رات)",    // Hijri date, written exactly as you want it shown. Optional
    venue: "Dubai Residential Oasis, Block-3 Flat 604, Dubai",    // Name and address of the place
    mapUrl: "https://www.google.com/maps/search/?api=1&query=Dubai+Residential+Oasis%2C+298+Damascus+Street%2C+Al+Qusais&query_place_id=ChIJ85yJojtcXz4RHu4gK1qFvvk"    // Google Maps link for the place. Optional
  },

  audio: {
    youtubeId: "_SFJaart6Zs",  // The part after "v=" in a YouTube link
    startAt: 8.5,              // The second where the tune begins
    file: ""                   // Or the song as a file in this website. Then there is no video at all
  },

  // The WhatsApp message. {name} and {link} are filled in for each guest. \n starts a new line.
  whatsappMessage:
    "Salaam {name},\n\n" +
    "With great happiness, we warmly invite you to our Darees ni Majlis on Saturday, 16 January 2027 at 7:15 PM.\n\n" +
    "Please open your invitation and let us know if you can join us:\n{link}\n\n" +
    "With warm regards,\n" +
    "Mustafa Nakhuda, Abbas Bhikapurwala, Huzaifa Rampurwala, Hamza Maimoon and Mustafa Kagazwala"
};
