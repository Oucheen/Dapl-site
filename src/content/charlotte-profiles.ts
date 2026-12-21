import type { CharlotteCity } from "./charlotte-zips";

type Profile = {
  area: string;
  nearby: CharlotteCity[];
  description: string;
  intro: string;
  notes: { index: number; tip: string };
  problem: string;
  detail: string;
  question: string;
  answer: string;
};

export const charlotteProfiles = {
  Belmont: {
    area: "Gaston County",
    nearby: ["Cramerton", "Mount Holly", "McAdenville"],
    description:
      "Request appliance repair in Belmont, NC 28012. DAPL checks leaking refrigerators, dishwashers that won't drain and laundry appliances that stop mid-cycle.",
    intro:
      "For a Belmont refrigerator visit, tell us where the water appeared first. A puddle under the freezer drawer, water inside the fresh food section and a drip from the dispenser give the technician different starting points.",
    notes: {
      index: 0,
      tip: "Note whether the leak follows ice production or water dispensing.",
    },
    problem: "Water collecting under refrigerator drawers",
    detail:
      "Mention any ice on the freezer floor and whether the refrigerator is still cooling. These details help us plan checks of the drain and water supply.",
    question:
      "Can you inspect a refrigerator with a separate undercounter ice maker?",
    answer:
      "List both units in your Belmont request. Include each model if available so we can confirm the equipment and time needed for the visit.",
  },
  "China Grove": {
    area: "Rowan County",
    nearby: ["Landis", "Kannapolis", "Concord"],
    description:
      "Schedule appliance repair in China Grove, NC 28023 for washers, dryers, refrigerators and cooking appliances. Check your ZIP with DAPL.",
    intro:
      "If your mailing address uses Kannapolis with ZIP 28023, enter the address exactly as it appears for the property. We use the installation address to schedule the China Grove visit.",
    notes: {
      index: 1,
      tip: "For drain trouble, tell us whether the washer door stays locked.",
    },
    problem: "Washer pauses with water in the tub",
    detail:
      "A machine that stops before the spin cycle may still be trying to drain. Note whether the display counts down or stays on the same minute.",
    question: "What if the washer drains eventually but leaves wet clothes?",
    answer:
      "Tell us whether the drum reached full spin and whether the last load was unusually heavy. Include any balance or drain message you saw.",
  },
  Cramerton: {
    area: "Gaston County",
    nearby: ["Belmont", "McAdenville", "Gastonia"],
    description:
      "Get appliance repair in Cramerton, NC 28032. DAPL diagnoses dishwasher drainage, oven heating, refrigerator and laundry problems.",
    intro:
      "Use the Cramerton address where the appliance is installed, even if a property manager in Belmont handles the booking. For an apartment, include the unit number and who can provide access.",
    notes: {
      index: 3,
      tip: "Include any recent work on the sink or garbage disposal.",
    },
    problem: "Water returns after the dishwasher drains",
    detail:
      "A tub that empties and refills later gives different clues from one that never drains. Tell us if you noticed water after using the kitchen sink.",
    question: "Can a landlord arrange a dishwasher visit in Cramerton?",
    answer:
      "Include the service address, the on-site contact and the person who can approve the repair. We will confirm access and scheduling before the appointment.",
  },
  Gastonia: {
    area: "Gaston County",
    nearby: ["Cramerton", "McAdenville", "Belmont"],
    description:
      "DAPL offers appliance repair in Gastonia, NC across 28052, 28054 and 28056. Request a visit for a warm fridge, noisy washer or dryer with weak heat.",
    intro:
      "Gastonia requests span three ZIP areas. Enter the ZIP of the home or business where the equipment is located. If a laundry pair has stopped working, describe what each machine did during its last cycle.",
    notes: {
      index: 2,
      tip: "Tell us whether the dryer uses gas or electricity.",
    },
    problem: "Dryer tumbles but towels stay damp",
    detail:
      "Note whether the clothes feel warm at the end of the cycle. A dryer with no heat and one that heats but takes several cycles need different checks.",
    question: "Do you work on commercial refrigerators in Gastonia?",
    answer:
      "We review select commercial refrigeration requests. Send the equipment type, brand, model and operating temperature so we can confirm whether we service that unit.",
  },
  Kannapolis: {
    area: "Greater Charlotte",
    nearby: ["Concord", "Landis", "China Grove"],
    description:
      "Book appliance repair in Kannapolis, NC 28081 and 28083. DAPL helps with refrigerator cooling loss, washer faults, dryer noise and ovens that won't heat.",
    intro:
      "For Kannapolis visits, use the street address where the appliance is installed. ZIP 28082 is for PO boxes. If your address uses 28023, 28025 or 28027, check that ZIP directly for the China Grove or Concord route.",
    notes: {
      index: 0,
      tip: "For an intermittent problem, include the time of the last temperature change.",
    },
    problem: "Refrigerator warms up overnight",
    detail:
      "Include any temperature warnings and whether the freezer was also affected. A record of when cooling returned helps us assess intermittent faults.",
    question: "Can I book a repair with a 28082 mailing address?",
    answer:
      "A PO box cannot identify the service location. Provide the physical address and its ZIP so we can confirm availability for the visit.",
  },
  Landis: {
    area: "Rowan County",
    nearby: ["China Grove", "Kannapolis", "Concord"],
    description:
      "Request appliance repair in Landis, NC 28088 for oven temperature issues, cooktop faults, refrigerators and laundry equipment.",
    intro:
      "For a Landis kitchen repair, specify whether the oven and burners share a single range or are separate appliances. A model number for each affected unit helps us prepare for the visit.",
    notes: {
      index: 4,
      tip: "For a range, mention whether the display and burners still work.",
    },
    problem: "Bake mode fails while broil works",
    detail:
      "Note whether the oven never starts preheating or stalls below the set temperature. Include the cooking mode and any code shown on the panel.",
    question: "Do I need the oven model before booking in Landis?",
    answer:
      "You can request a visit with the brand and symptoms. If you have the model on a receipt or in a manual, send it along for a more specific equipment check.",
  },
  McAdenville: {
    area: "Gaston County",
    nearby: ["Cramerton", "Belmont", "Gastonia"],
    description:
      "Check McAdenville, NC appliance repair coverage for ZIP 28101. DAPL handles freezer frost, ice maker issues, laundry faults and kitchen appliance repairs.",
    intro:
      "Some mailing forms display McAdenville as Mc Adenville. Use 28101 with the full street address for your request. For ice production problems, specify a refrigerator ice maker or a separate ice machine.",
    notes: {
      index: 5,
      tip: "Mention whether the machine makes small cubes, clumps or no ice.",
    },
    problem: "Ice machine fills but produces little ice",
    detail:
      "Tell us whether the machine completes a cycle and whether water collects in the bin. Include the installation type and any cleaning indicator.",
    question: "Can you check an undercounter ice machine in McAdenville?",
    answer:
      "Send the brand and model and describe whether the unit is built into cabinetry. We will confirm service for that model and discuss access before scheduling.",
  },
  Midland: {
    area: "Cabarrus County",
    nearby: ["Harrisburg", "Concord", "Mint Hill"],
    description:
      "DAPL provides appliance repair in Midland, NC 28107 for freezers, refrigerators, washers, dryers and other kitchen appliances.",
    intro:
      "For Midland properties with more than one building, identify the entrance and the unit location. For a freezer in a garage or outbuilding, include whether it is upright or chest style.",
    notes: {
      index: 5,
      tip: "Mention any alarm and the last temperature shown on the display.",
    },
    problem: "Freezer runs continuously with frost near the lid",
    detail:
      "Describe where the frost is heaviest and whether the lid closes evenly. A technician can assess sealing and temperature control during the visit.",
    question: "Can you check both a garage freezer and a kitchen refrigerator?",
    answer:
      "List the two locations and symptoms separately. We will check whether both appliances can be inspected in one Midland appointment.",
  },
  Mooresville: {
    area: "Iredell County",
    nearby: ["Davidson", "Cornelius", "Huntersville"],
    description:
      "Check appliance repair in Mooresville, NC 28115. DAPL helps with refrigerators, wine coolers, laundry machines and built-in dishwashers.",
    intro:
      "Our current Mooresville list covers 28115. If your property has another Mooresville ZIP, call to check the address before booking. For built-in cooling equipment, note whether the unit sits under a counter or inside a full-height cabinet.",
    notes: {
      index: 5,
      tip: "For dual-zone wine coolers, include readings for both compartments.",
    },
    problem: "Wine cooler holds one temperature but loses the other",
    detail:
      "Tell us the setpoint and actual reading for each zone. Mention any fan noise and whether the temperature changes with the door closed.",
    question: "Does the Mooresville page cover every Lake Norman address?",
    answer:
      "Coverage depends on the service ZIP. Our Mooresville listing is 28115. Davidson, Cornelius and Huntersville have their own entries in the coverage checker.",
  },
  "Mount Holly": {
    area: "Gaston County",
    nearby: ["Belmont", "Cramerton", "Gastonia"],
    description:
      "Schedule appliance repair in Mount Holly, NC 28120. DAPL diagnoses noisy dryers, leaking washers, refrigerators and kitchen appliances.",
    intro:
      "Whether your address reads Mt Holly or Mount Holly, enter 28120 for the local coverage check. For a noisy dryer, describe whether the sound starts as the drum turns or after the machine warms up.",
    notes: {
      index: 2,
      tip: "Mention whether the sound repeats once per drum rotation.",
    },
    problem: "Dryer makes a scraping or rhythmic sound",
    detail:
      "A steady squeal and a repeating thump point to different moving parts. Describe what you heard on the last load and whether the drum slowed down.",
    question: "Can a repair visit cover a dryer in a narrow closet?",
    answer:
      "Describe the closet doors, available clearance and any stacked washer. We can review access requirements before confirming your Mount Holly appointment.",
  },
  Pineville: {
    area: "Mecklenburg County",
    nearby: ["Steele Creek", "Fort Mill", "Charlotte"],
    description:
      "Request appliance repair in Pineville, NC 28134. DAPL checks dishwasher leaks, compact washers, refrigerator faults and ovens that shut off early.",
    intro:
      "For Pineville homes and apartments near the South Carolina line, include the state and ZIP of the service address. If a compact appliance is tucked under a counter, mention any trim or panel around it.",
    notes: {
      index: 3,
      tip: "For dishwasher leaks, describe which edge of the door gets wet.",
    },
    problem: "Dishwasher leaks midway through washing",
    detail:
      "A leak during spraying can involve door fit, spray direction or suds. Mention whether the floor was dry during the initial fill.",
    question: "Can you service a compact dishwasher in a Pineville apartment?",
    answer:
      "Share the model and whether it is a drawer, countertop or built-in unit. Include the unit number and any building access instructions.",
  },
  "Lake Park": {
    area: "Union County",
    nearby: ["Indian Trail", "Stallings", "Matthews"],
    description:
      "Find appliance repair in Lake Park, NC 28079. DAPL helps with washer spin problems, dryers, refrigerators and dishwasher faults.",
    intro:
      "Lake Park shares ZIP 28079 with Indian Trail. The shaded area includes both communities. Use the street address and unit number for the home where the appliance needs service.",
    notes: {
      index: 1,
      tip: "Mention whether the washer displays a door or lid lock warning.",
    },
    problem: "Washer locks but never begins spinning",
    detail:
      "Tell us if water drains before the machine pauses and whether the lock clicks repeatedly. Those observations help separate drain and lid lock symptoms.",
    question:
      "My address shows Indian Trail. Can I still use the Lake Park page?",
    answer:
      "Yes. Enter the mailing city used for your street and ZIP 28079. You only need to send one request for the property.",
  },
  "Wesley Chapel": {
    area: "Union County",
    nearby: ["Weddington", "Matthews", "Stallings"],
    description:
      "Book appliance repair for Wesley Chapel, NC addresses in 28104. DAPL checks double ovens, cooktops, refrigerators and laundry appliances.",
    intro:
      "Wesley Chapel shares 28104 with Matthews, Stallings and Weddington. The map highlights the shared ZIP area. If the address on your appliance warranty differs from your current home, send the installation address.",
    notes: {
      index: 4,
      tip: "Identify the upper or lower cavity if you have a double wall oven.",
    },
    problem: "One wall oven heats more slowly than the other",
    detail:
      "Include the selected mode and the approximate preheat time for the affected oven. Mention whether both displays respond to temperature changes.",
    question: "Do you need a model number for each oven?",
    answer:
      "For a single double-oven assembly, one model number usually identifies both cavities. For two separate wall ovens, include the model of each unit needing service.",
  },
  Unionville: {
    area: "Union County",
    nearby: ["Monroe", "Indian Trail", "Midland"],
    description:
      "Check Unionville, NC repair coverage for ZIP 28110. Request DAPL service for a fridge that freezes food, a leaking washer or a dryer that stops early.",
    intro:
      "Unionville addresses can use Monroe as the mailing city for 28110. Enter that ZIP and include the street where the appliance is located. If the refrigerator is too cold, tell us which shelves or drawers are affected.",
    notes: {
      index: 0,
      tip: "Include the temperature setting and whether the freezer also changed.",
    },
    problem: "Produce freezes in the fresh food section",
    detail:
      "Food freezing only near the back wall presents a different pattern from freezing across several shelves. Mention whether the display matches what you observe.",
    question: "Which ZIP should I use if the booking form suggests Monroe?",
    answer:
      "Use the physical address ZIP. For Unionville coverage here that is 28110. A Monroe mailing label does not require a second booking.",
  },
  Marvin: {
    area: "Union County",
    nearby: ["Waxhaw", "Weddington", "Indian Land"],
    description:
      "DAPL offers appliance repair in Marvin, NC 28173. Request help with built-in refrigerators, ice dispensers, ovens and laundry appliances.",
    intro:
      "Marvin and Waxhaw share ZIP 28173. The highlighted area covers the postal zone. For a panel-ready refrigerator in Marvin, let us know whether the water or ice dispenser is inside the door or on the exterior.",
    notes: {
      index: 0,
      tip: "Mention custom panels, separate freezer columns or an integrated ice maker.",
    },
    problem: "Ice bin fills but the dispenser will not deliver cubes",
    detail:
      "If the bin contains ice, note whether the dispenser motor runs and whether water still flows. The technician can focus on the delivery system as well as ice production.",
    question: "Should I remove a custom refrigerator panel before the visit?",
    answer:
      "Leave the panels in place. Include the appliance brand and any visible model information so we can review the installation before the Marvin appointment.",
  },
} satisfies Partial<Record<CharlotteCity, Profile>>;
