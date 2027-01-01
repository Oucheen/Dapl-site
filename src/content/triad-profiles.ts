import type { TriadCity } from "./triad";

type Profile = {
  area: string;
  nearby: TriadCity[];
  description: string;
  intro: string;
  notes: { tip: string };
  relatedNeeds: { title: string; text: string }[];
  problem: string;
  detail: string;
  question: string;
  answer: string;
};

export const triadProfiles = {
  Advance: {
    relatedNeeds: [
      { title: "Second refrigerator warms in the garage", text: "Include the room conditions and which compartment warmed first. If the kitchen unit is also affected, list it separately." },
      { title: "Dryer stops with time remaining", text: "Tell us how many minutes were left and whether the display stayed lit or showed an error." },
    ],
    area: "Davie County",
    nearby: ["Clemmons", "Mocksville", "Winston-Salem"],
    description:
      "Request appliance repair in Advance, NC 27006. DAPL can help with a warming freezer, a leaking refrigerator, or a washer that won't drain.",
    intro:
      "If your mailing address says Bermuda Run and your ZIP is 27006, use the Advance coverage check. For a second refrigerator or a standalone freezer, tell us where the unit is located and whether it shares space with another appliance.",
    notes: {
      tip: "For a garage freezer, mention whether the temperature changes overnight.",
    },
    problem: "Freezer alarm with no visible frost",
    detail:
      "A high-temperature alarm and a door alarm can sound similar. Note the exact message, displayed temperature and whether the unit runs continuously.",
    question: "Can I request a visit for a second freezer in Advance?",
    answer:
      "Yes. Tell us whether it is an upright or chest freezer, where it is installed and what the display shows. Include a separate model number for each unit.",
  },
  Clemmons: {
    relatedNeeds: [
      { title: "Sink water appears in the dishwasher", text: "If water appeared after the sink emptied, mention that sequence and any recent plumbing work." },
      { title: "Washer drawer overflows on rinse", text: "Tell us which compartment held liquid after the load and whether the leak started before the drum turned." },
    ],
    area: "Forsyth County",
    nearby: ["Advance", "Winston-Salem", "Mocksville"],
    description:
      "Book kitchen and laundry appliance repair in Clemmons, NC. DAPL checks dishwasher leaks, washer drain faults and dryer heating problems in ZIP 27012.",
    intro:
      "For a built-in dishwasher in Clemmons, the timing of a leak is particularly useful. A puddle during filling tells us something different from water appearing under the sink as the cycle ends.",
    notes: {
      tip: "Mention recent cabinet, sink or dishwasher installation work.",
    },
    problem: "Water under the dishwasher door",
    detail:
      "Tell us which side gets wet and whether you noticed suds or standing water. A photo of the leak location can help us plan access around the cabinets.",
    question: "Do I need to pull out my built-in dishwasher before the visit?",
    answer:
      "Leave the unit installed. Clear the space in front of it and let us know if a raised floor or custom panel limits access.",
  },
  "High Point": {
    relatedNeeds: [
      { title: "Dispenser delivers water slowly", text: "Mention when the flow changed and if the ice cubes became smaller around the same time." },
      { title: "Standalone ice machine runs with an empty bin", text: "Describe the last batch and whether you noticed water circulating or an indicator flashing." },
    ],
    area: "Piedmont Triad",
    nearby: ["Jamestown", "Thomasville", "Greensboro"],
    description:
      "Find appliance repair in High Point, NC for refrigerators, ice makers, washers and dryers. Check your ZIP and request an appointment with DAPL.",
    intro:
      "High Point service requests cover four listed ZIP codes. If your address uses Archdale and ZIP 27263, enter that ZIP in the checker. Include the unit number for apartments and the appliance location for buildings with multiple entrances.",
    notes: {
      tip: "For an ice maker issue, tell us whether the water dispenser works.",
    },
    problem: "Refrigerator cools but makes no ice",
    detail:
      "An empty ice bin and a dispenser that won't release ice involve different parts. Tell us whether the bin fills, whether cubes clump together and when ice production changed.",
    question:
      "Can you check a refrigerator and a washer on one High Point visit?",
    answer:
      "List both units, their brands and symptoms in one request. We will confirm whether the route has enough time to inspect both during the same appointment.",
  },
  Jamestown: {
    relatedNeeds: [
      { title: "Upper dryer rattles during tumbling", text: "Describe the sound from the last load and whether the washer beneath it was running simultaneously." },
      { title: "Washer door catches on the frame", text: "Mention the hinge side and whether the latch lines up. Note if the pair was recently moved or stacked." },
    ],
    area: "Guilford County",
    nearby: ["High Point", "Greensboro", "Kernersville"],
    description:
      "DAPL offers appliance repair in Jamestown, NC 27282. Request help with noisy washers, stacked dryers, refrigerators and built-in kitchen appliances.",
    intro:
      "For Jamestown addresses between High Point and Greensboro, use the street address where the appliance is installed. For a laundry closet, describe the layout so the technician can plan access to the upper and lower units.",
    notes: {
      tip: "Specify a single laundry center or two separate stacked machines.",
    },
    problem: "Stacked washer shakes during spin",
    detail:
      "Note whether the shaking starts with a heavy load or happens on every spin. Include any imbalance code and whether the unit was recently moved.",
    question: "Which model number should I send for a stacked laundry pair?",
    answer:
      "Send the number for the affected machine if you can see it. For a single laundry center, include its shared model number and specify whether the washer or dryer has the problem.",
  },
  Kernersville: {
    relatedNeeds: [
      { title: "Towels stay damp in the center", text: "If lightweight items dried in the same load, mention that difference and the dryness option selected." },
      { title: "Washer leaves clothes heavier than usual", text: "Tell us if the final spin was unusually quiet or short before the clothes went into the dryer." },
    ],
    area: "Piedmont Triad",
    nearby: ["Winston-Salem", "Greensboro", "High Point"],
    description:
      "Schedule appliance repair in Kernersville, NC 27284. DAPL diagnoses dryers that stop early, washers that won't spin and kitchen appliances that won't start.",
    intro:
      "For Kernersville visits between Winston-Salem and Greensboro, the ZIP and full address help confirm the route. If a dryer stops with damp clothes inside, tell us whether the last load used timed dry or an automatic cycle.",
    notes: {
      tip: "Include the cycle name and approximate run time before shutdown.",
    },
    problem: "Dryer stops before clothes are dry",
    detail:
      "A cycle that ends after a few minutes calls for different checks than a full cycle with weak heat. Mention any warning lights or unusual sounds before the stop.",
    question: "What if my dryer works on timed dry but stops on automatic?",
    answer:
      "Include that distinction in the request. It helps the technician assess moisture sensing alongside heating and airflow. Note whether light and heavy fabrics behave differently.",
  },
  Lexington: {
    relatedNeeds: [
      { title: "One cavity cooks faster", text: "For a double oven, identify which cavity runs behind and the baking mode used in each." },
      { title: "Cooktop ring heats only in the middle", text: "Describe the inner and outer rings separately and which pan size setting appeared on the control." },
    ],
    area: "Davidson County",
    nearby: ["Thomasville", "Salisbury", "Winston-Salem"],
    description:
      "Request appliance repair in Lexington, NC 27292 and 27295. DAPL helps with oven preheating, cooktop burners, refrigeration and laundry problems.",
    intro:
      "Our Lexington coverage includes two ZIP areas. For a cooking appliance, let us know whether you have a freestanding range, a separate cooktop or a wall oven. Include the fuel type and the affected cooking mode.",
    notes: {
      tip: "For a double oven, identify the upper or lower compartment.",
    },
    problem: "Oven reaches preheat but bakes unevenly",
    detail:
      "Describe which foods brown unevenly and whether the issue affects bake, convection or broil. Details about preheat time help separate temperature and airflow symptoms.",
    question: "Can I schedule service for just one burner on a range?",
    answer:
      "Yes. Specify the burner position, whether it heats at all and whether the oven still works. The range model number helps identify the correct burner assembly.",
  },
  Mocksville: {
    relatedNeeds: [
      { title: "Water appears at the front corner", text: "Mention whether the first wet spot was below the door or closer to the detergent drawer and if suds were visible." },
      { title: "Wash cycle ends before the rinse", text: "Describe the last completed step and whether the lid unlocked while water remained in the basket." },
    ],
    area: "Davie County",
    nearby: ["Advance", "Clemmons", "Salisbury"],
    description:
      "Check DAPL appliance repair coverage in Mocksville, NC 27028. Request service for a leaking washer, a warm refrigerator or a dryer with no heat.",
    intro:
      "For a Mocksville service request, include the entrance or driveway to use if several buildings share the same address. For a washer leak, tell us where the water first appeared and how far the cycle had progressed.",
    notes: {
      tip: "Mention whether the washer is a front-loader or top-loader.",
    },
    problem: "Washer leaks only while draining",
    detail:
      "Water around the back of the washer during draining may have a different source from a door leak. Describe any backup at the drain and whether water remained inside.",
    question: "Can I request washer repair without an error code?",
    answer:
      "Yes. Tell us the last completed cycle stage and whether the door unlocked, the drum spun and water drained. A visible error code is helpful but optional.",
  },
  Salisbury: {
    relatedNeeds: [
      { title: "Food freezes near the back wall", text: "Name the shelf where freezing occurs and whether items in the door still feel warmer than usual." },
      { title: "Freezer fan sound changes", text: "Describe whether the sound is constant or fades when the door opens. Note any visible ice near the rear wall." },
    ],
    area: "Rowan County",
    nearby: ["Lexington", "Mocksville", "Thomasville"],
    description:
      "DAPL serves Salisbury, NC ZIP codes 28144, 28146 and 28147. Schedule refrigerator, freezer, dishwasher or laundry appliance repair at your address.",
    intro:
      "For a Salisbury visit, enter the ZIP of the appliance location, especially if your mailing address uses East Spencer or Granite Quarry. For cooling loss, tell us which compartment warmed first and whether the freezer is still holding temperature.",
    notes: {
      tip: "Include any temperature readings already shown on the control panel.",
    },
    problem: "Fresh food compartment warm while freezer stays cold",
    detail:
      "The difference between compartments helps narrow the inspection to airflow, frost buildup or temperature controls. Mention fan noise and when the cooling change began.",
    question: "Can I request service for a built-in refrigerator in Salisbury?",
    answer:
      "Send the brand and model if visible and mention custom doors or surrounding cabinetry. We will check the model and access requirements before confirming the appointment.",
  },
  Thomasville: {
    relatedNeeds: [
      { title: "Dishwasher detergent stays dry", text: "Tell us if the cup opened, whether a large tray was nearby and which rack appeared wet at the end." },
      { title: "Glasses have a cloudy finish", text: "Describe whether the film wipes away and whether ceramic plates from the same cycle show similar spots." },
    ],
    area: "Piedmont Triad",
    nearby: ["High Point", "Lexington", "Jamestown"],
    description:
      "Get appliance repair in Thomasville, NC 27360 for dishwashers, ovens, refrigerators, dryers and washers. Check your address and request a DAPL visit.",
    intro:
      "Use ZIP 27360 for a Thomasville request, even if High Point or Lexington is the nearest larger city. For poor dishwasher cleaning, tell us whether the upper rack, lower rack or both came out dirty.",
    notes: {
      tip: "Describe any detergent left in the dispenser after the wash.",
    },
    problem: "Dishes on the upper rack stay dirty",
    detail:
      "A clean lower rack and a dirty upper rack can point to differences in water circulation. Note whether the upper rack was recently adjusted and whether the wash sounded unusually quiet.",
    question:
      "What details help with a dishwasher that runs but leaves residue?",
    answer:
      "Describe the residue, which rack is affected and whether the unit drains fully. Mention any recent change in detergent or wash settings when you book.",
  },
  "Cleveland": {
    relatedNeeds: [
      { title: "Washer repeats the rinse", text: "Include the load size, whether the timer returned to an earlier minute and any balance message on the display." },
      { title: "Dryer takes longer after a wash problem", text: "Mention whether clothes felt wetter leaving the washer before the drying time changed." },
    ],
    area: "Rowan County",
    nearby: ["Woodleaf", "Mount Ulla", "Salisbury"],
    description:
      "Schedule washer, dryer or kitchen appliance repair in Cleveland, NC 27013. DAPL confirms appointment times for Rowan County addresses.",
    intro:
      "For service in Cleveland, enter the street address where the appliance is installed. If a washer stops mid-cycle, tell us which setting you used and whether the door stayed locked.",
    notes: {
      tip: "Include the washer model and the last cycle that finished normally.",
    },
    problem: "Washer drains but leaves clothes soaking wet",
    detail:
      "A load that stays wet after the water drains is different from a tub full of water. Tell us whether the drum reached its usual spin speed or repeatedly paused to redistribute the load.",
    question: "What if my washer only struggles with towels or bedding?",
    answer:
      "Include the type of load and any balance message in your request. Mention whether ordinary clothing still comes out spun dry. You can book without repeating the cycle.",
  },
  "Woodleaf": {
    relatedNeeds: [
      { title: "Ice forms beneath a freezer basket", text: "Describe the thickness and location of the ice and whether the bottom basket now catches when it slides." },
      { title: "Water collects under the dispenser", text: "Tell us if the tray fills between uses or only after dispensing ice or water." },
    ],
    area: "Rowan County",
    nearby: ["Cleveland", "Mocksville", "Salisbury"],
    description:
      "Book refrigerator and kitchen appliance repair in Woodleaf, NC 27054. DAPL also handles freezer, washer and dryer service requests.",
    intro:
      "If you have more than one refrigerator at your Woodleaf address, identify the unit that needs attention. A photo of its model label helps us distinguish similar models before the visit.",
    notes: {
      tip: "Note whether water appears inside the refrigerator or on the floor.",
    },
    problem: "Water collects beneath the produce drawers",
    detail:
      "Water inside the cabinet can follow a different path from a leak behind the unit. Describe where you first saw moisture and whether the freezer floor also has a sheet of ice.",
    question: "Do I need to move the refrigerator before the appointment?",
    answer:
      "Leave the refrigerator in place. Let us know if it is built into cabinetry or has a water connection, and describe any space restrictions around it.",
  },
  "Colfax": {
    relatedNeeds: [
      { title: "Dryer pauses on bulky cycles", text: "Note whether bedding comes out tangled, which dryness setting you chose and if the drum stopped before the timer ended." },
      { title: "Laundry room has two dryer units", text: "Identify which unit is affected by position or model and whether the problem involves heat, tumbling or both." },
    ],
    area: "Guilford County",
    nearby: ["Kernersville", "High Point", "Greensboro"],
    description:
      "Request dryer, washer and kitchen appliance repair in Colfax, NC 27235. Share your appliance model and symptoms with DAPL to arrange a visit.",
    intro:
      "For a Colfax laundry appointment, describe the installation as well as the symptom. A stacked pair, a single laundry center and two side-by-side machines have different access requirements.",
    notes: {
      tip: "Include a photo of the control panel if the cycle names are hard to describe.",
    },
    problem: "Dryer ends a sensor cycle while clothes are still damp",
    detail:
      "If you have noticed a difference between timed drying and automatic cycles, tell us how long each ran. A short cycle with damp clothes gives a different clue from a full cycle with no heat.",
    question: "Which model number should I send for a stacked dryer?",
    answer:
      "For separate machines, send the dryer model if you can see it. For a one-piece laundry center, send the shared model number. A photo of the full setup is useful if the label is out of reach.",
  },
  "Linwood": {
    relatedNeeds: [
      { title: "Pump sound continues after draining", text: "Mention whether the bottom looks empty when the sound continues and if the panel responds to commands." },
      { title: "Dishwasher stops before drying", text: "Report the last light that stayed on and whether the dishes were still soapy or already rinsed." },
    ],
    area: "Davidson County",
    nearby: ["Lexington", "Spencer", "Salisbury"],
    description:
      "Arrange dishwasher, refrigerator or laundry appliance repair in Linwood, NC 27299. DAPL confirms service windows using your street address.",
    intro:
      "When requesting a dishwasher visit in Linwood, tell us whether the issue appeared after installation, sink work or a change to the disposal. Include any flashing light pattern from the controls.",
    notes: {
      tip: "Describe how high the water sits relative to the bottom of the tub.",
    },
    problem: "Water returns to the dishwasher after the cycle",
    detail:
      "Some water can remain down in the filter well. Water covering the floor of the tub, especially if it appears later, is a useful detail to include when you schedule.",
    question: "Should I mention a kitchen sink that also drains slowly?",
    answer:
      "Yes. Tell us if water backs up when the sink is in use or only when the dishwasher runs. This helps us discuss whether the problem may involve the shared drain.",
  },
  "Pleasant Garden": {
    relatedNeeds: [
      { title: "Convection setting changes results", text: "Tell us if uneven browning was limited to convection and whether the same side of the tray browned first." },
      { title: "Oven controls reset during baking", text: "Include the mode and whether the clock lost its time or just the temperature setting disappeared." },
    ],
    area: "Guilford County",
    nearby: ["Greensboro", "Jamestown", "High Point"],
    description:
      "Schedule appliance repair in Pleasant Garden, NC 27313. DAPL helps with oven temperature problems, cooktop faults and kitchen or laundry repairs.",
    intro:
      "For an oven visit in Pleasant Garden, tell us whether you have a freestanding range, a wall oven or a double oven. On a double oven, identify which cavity has the problem.",
    notes: {
      tip: "Include the cooking mode and any temperature shown when the fault appeared.",
    },
    problem: "Oven preheats but baking results are uneven",
    detail:
      "Describe whether food consistently browns on one side, takes longer than usual or cooks differently in convection mode. Mention whether the preheat signal still sounds at the usual time.",
    question: "Can I book an oven repair if the cooktop still works?",
    answer:
      "Yes. On a range, the oven and surface elements can behave differently. Tell us which functions still work and whether the display shows a fault code.",
  },
  "Mount Ulla": {
    relatedNeeds: [
      { title: "Chest freezer lid sits unevenly", text: "Describe whether the gap follows a corner or runs along the hinge side and whether the lid feels harder to close." },
      { title: "Freezer alarm after loading", text: "Mention what was added and how long the warning lasted. Include the temperature shown if available." },
    ],
    area: "Rowan County",
    nearby: ["Cleveland", "Woodleaf", "Salisbury"],
    description:
      "Request freezer, refrigerator and laundry appliance repair in Mount Ulla, NC 28125. DAPL checks route availability for your service address.",
    intro:
      "For a freezer visit in Mount Ulla, include the location of the unit and any access details for a separate building. If two units are affected, list the symptoms for each one.",
    notes: {
      tip: "Note whether the freezer is upright, chest-style or part of a refrigerator.",
    },
    problem: "Frost keeps forming along one edge of the freezer",
    detail:
      "A narrow strip of frost near the lid or door looks different from a heavy layer across the rear wall. A photo showing the pattern helps us prepare for the inspection.",
    question: "Can I request service for a freezer in a detached garage?",
    answer:
      "Yes. Include the street address, directions to the correct building and the freezer model if available. We will confirm access and scheduling details before the visit.",
  },
  "Spencer": {
    relatedNeeds: [
      { title: "Ice comes out crushed only", text: "Tell us which selection lit up and whether the pieces in the storage bin were intact or clumped together." },
      { title: "Dispenser light works but motor is quiet", text: "Describe what you heard when the paddle was used and whether water delivery was affected too." },
    ],
    area: "Rowan County",
    nearby: ["Salisbury", "Linwood", "Lexington"],
    description:
      "Book appliance repair in Spencer, NC 28159 with DAPL. Request help with a refrigerator ice maker, water dispenser, dishwasher, washer or dryer.",
    intro:
      "For a Spencer refrigerator appointment, describe whether the issue affects ice production, dispensing or both. If your mailing address uses another city name, include the ZIP where the appliance is located.",
    notes: {
      tip: "Mention any recent filter replacement and whether water flow changed afterward.",
    },
    problem: "Ice maker fills the bin but the dispenser will not deliver ice",
    detail:
      "Ice in the bin tells us the unit has made ice recently. Note whether the dispenser is silent, makes a motor sound or releases only crushed ice when cubes are selected.",
    question: "How do I book a problem with a built-in ice maker?",
    answer:
      "For an ice maker inside the refrigerator, provide the refrigerator model. For a separate undercounter machine, send its own model and mention whether it has a drain pump.",
  },
} satisfies Record<Exclude<TriadCity, "Greensboro" | "Winston-Salem">, Profile>;
