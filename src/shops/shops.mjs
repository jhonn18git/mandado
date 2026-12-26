// The three demo shops. Everything about them is made up. busy holds the visits already
// booked in a normal week.
export const SHOPS = [
  {
    id: "patitas", port: 8081, host: "localhost", network: "patitas_vet", front: "patitas_assistant", prefix: "PAT",
    name: "Patitas del Sur", kind: "Vet clinic", color: "#1f5fae", tint: "#e6effa", place: [2, 7], street: "Calle Los Ceibos 14",
    line: "A small vet clinic for dogs and cats. Two vets, one scale, plenty of patience.",
    offers: "vaccines, check-ups, deworming and grooming for dogs and cats",
    cannot: "no emergencies, no home visits, no medical advice, no online payment, no changing or cancelling a booking",
    services: [
      { id: "vaccine", name: "Vaccine shot", minutes: 15, price: 80, note: "Bring the vaccine card if there is one." },
      { id: "checkup", name: "Check-up", minutes: 30, price: 100, note: "Includes weight and temperature." },
      { id: "deworming", name: "Deworming", minutes: 15, price: 40, note: "The dose depends on weight, so the pet has to come." },
      { id: "grooming", name: "Bath and haircut", minutes: 90, price: 90, note: "You can leave the pet and come back." },
    ],
    hours: { mon: [["09:00", "12:30"], ["15:00", "19:00"]], tue: [["09:00", "12:30"], ["15:00", "19:00"]], wed: [["09:00", "12:30"], ["15:00", "19:00"]], thu: [["09:00", "12:30"], ["15:00", "19:00"]], fri: [["09:00", "12:30"], ["15:00", "19:00"]], sat: [["09:00", "13:00"]] },
    busy: { mon: [["09:30", "11:00"], ["16:00", "17:00"]], tue: [["10:00", "11:30"]], wed: [["09:00", "10:00"], ["17:00", "18:30"]], thu: [["11:00", "12:30"]], fri: [["09:00", "10:30"], ["15:00", "16:30"]], sat: [["09:00", "10:15"], ["11:00", "11:45"]] },
    ask: "Does my cat need an appointment for deworming, and what does it cost?",
  },
  {
    id: "kantuta", port: 8082, host: "localhost", network: "kantuta_moto", front: "kantuta_assistant", prefix: "KAN",
    name: "Moto Taller Kantuta", kind: "Motorbike workshop", color: "#b3261e", tint: "#fbe9e7", place: [6, 5], street: "Avenida del Molle 203",
    line: "Motorbikes in, motorbikes out. We tell you the price before we touch a bolt.",
    offers: "oil changes, brake adjustments, tyre repairs and tune-ups for motorbikes",
    cannot: "no cars, no towing, no spare parts sales, no online payment, no changing or cancelling a booking",
    services: [
      { id: "oil", name: "Oil change", minutes: 30, price: 70, note: "Labour and one litre of oil." },
      { id: "brakes", name: "Brake adjustment", minutes: 30, price: 50, note: "New pads cost extra, and we ask first." },
      { id: "tyre", name: "Tyre repair", minutes: 30, price: 25, note: "Per tyre." },
      { id: "tuneup", name: "Full tune-up", minutes: 120, price: 180, note: "Leave the bike and come back." },
    ],
    hours: { mon: [["08:30", "12:30"], ["14:30", "18:30"]], tue: [["08:30", "12:30"], ["14:30", "18:30"]], wed: [["08:30", "12:30"], ["14:30", "18:30"]], thu: [["08:30", "12:30"], ["14:30", "18:30"]], fri: [["08:30", "12:30"], ["14:30", "18:30"]], sat: [["08:30", "12:30"]] },
    busy: { mon: [["08:30", "10:00"]], tue: [["09:00", "10:30"], ["15:00", "17:00"]], wed: [["10:00", "12:00"]], thu: [["08:30", "09:30"], ["14:30", "16:00"]], fri: [["11:00", "12:30"]], sat: [["08:30", "09:15"], ["10:15", "11:00"]] },
    ask: "How long does a brake adjustment take, and is there room on Saturday?",
  },
  {
    id: "dosclavos", port: 8083, host: "localhost", network: "dosclavos_hardware", front: "dosclavos_assistant", prefix: "DOS",
    name: "Ferretería Dos Clavos", kind: "Hardware shop", color: "#8a5200", tint: "#fbf0dc", place: [8, 2], street: "Calle Junín Vieja 77",
    line: "Keys, paint and the one screw nobody else has.",
    offers: "key copies, paint mixing, glass cutting and prepared pickups",
    cannot: "no delivery, no building advice, no online payment, no changing or cancelling a booking",
    services: [
      { id: "key", name: "Key copy", minutes: 15, price: 15, note: "House keys only. Bring the original." },
      { id: "paint", name: "Paint mixed to colour", minutes: 15, price: 120, note: "One gallon of indoor paint." },
      { id: "glass", name: "Glass cut to size", minutes: 30, price: 60, note: "Up to 50 by 70 cm. Bring the measurements." },
      { id: "pickup", name: "Pick up a prepared order", minutes: 15, price: 0, note: "You pay for the order itself at the counter." },
    ],
    hours: { mon: [["08:00", "12:30"], ["14:30", "19:00"]], tue: [["08:00", "12:30"], ["14:30", "19:00"]], wed: [["08:00", "12:30"], ["14:30", "19:00"]], thu: [["08:00", "12:30"], ["14:30", "19:00"]], fri: [["08:00", "12:30"], ["14:30", "19:00"]], sat: [["08:00", "13:00"]] },
    busy: { mon: [["08:00", "09:00"]], tue: [["11:00", "12:00"]], wed: [["15:00", "16:00"]], thu: [["09:00", "10:00"]], fri: [["08:00", "09:30"], ["17:00", "18:00"]], sat: [["09:00", "09:30"], ["11:15", "11:30"]] },
    ask: "Can you copy a house key on Friday afternoon?",
  },
];
export const FRONT = { id: "mandado", port: 8080, host: "127.0.0.1", network: "mandado_errands", front: "mandado_assistant", name: "Mandado" };
