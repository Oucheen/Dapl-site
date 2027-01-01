import { triadZips } from "./triad";
import { triadProfiles } from "./triad-profiles";
import { charlotteProfiles } from "./charlotte-profiles";
import { charlotteZips, poBoxZips } from "./charlotte-zips";

export type ServiceAreaPageContent = {
  slug: string;
  city: string;
  state: "NC" | "SC";
  countyOrArea: string;
  nearbyLabel: string;
  heroTitle: string;
  heroDescription: string;
  metaTitle: string;
  metaDescription: string;
  keywords: string[];
  introTitle: string;
  introText: string;
  localNotes: string[];
  commonNeeds: {
    title: string;
    text: string;
  }[];
  serviceHighlights: string[];
  nearbyCities: string[];
  faqs: {
    question: string;
    answer: string;
  }[];
};

const sharedHighlights = [
  "Same-day appointments when scheduling allows",
  "Clear recommendations before major repair decisions",
  "Service for many major residential appliance brands",
];

const profiles = { ...triadProfiles, ...charlotteProfiles };
const regionalZips = { ...triadZips, ...charlotteZips };

function regionalPage(city: keyof typeof profiles): ServiceAreaPageContent {
  const { area, nearby, description, intro, notes, question, answer, problem, detail } = profiles[city];
  const zips = regionalZips[city].filter(zip => !poBoxZips.includes(zip)).join(", ");
  const region = Object.hasOwn(triadProfiles, city) ? "Triad" : "Greater Charlotte";
  const heroTitle = `Appliance Repair in ${city}, NC`;
  const commonNeeds = [{ title: problem, text: detail }, ...profiles[city].relatedNeeds];
  return {
    city, state: "NC", countyOrArea: area, heroTitle,
    slug: "appliance-repair-" + city.toLowerCase().replaceAll(" ", "-") + "-nc",
    heroDescription: description,
    metaTitle: heroTitle + (city === "Pleasant Garden" || city === "Wesley Chapel" ? " | DAPL" : " | DAPL Appliance Repair"),
    metaDescription: description,
    keywords: ["appliance repair", "refrigerator repair", "washer repair", "dryer repair"].map(service => `${service} ${city} NC`),
    introTitle: `Planning your ${city} service visit`,
    introText: intro,
    localNotes: [`Local ZIP coverage: ${zips}`, notes.tip, "Call with your service address to confirm an appointment window."],
    commonNeeds, serviceHighlights: sharedHighlights,
    nearbyCities: nearby, nearbyLabel: nearby.join(", "),
    faqs: [
      {question: `Which ZIP codes do you serve in ${city}, NC?`, answer: `Our ${city} service list includes ${zips}. If your mailing city differs, check your ZIP above or call with the full street address.`},
      {question, answer},
      {question: `Can I schedule same-day appliance repair in ${city}?`, answer: `Same-day appointments depend on the ${region} route and available time slots. Call with your ZIP code and appliance details to check today's schedule.`},
    ],
  };
}

export const serviceAreaPages: ServiceAreaPageContent[] = [
  {
    slug: "appliance-repair-charlotte-nc",
    city: "Charlotte",
    state: "NC",
    countyOrArea: "Mecklenburg County",
    nearbyLabel: "Charlotte neighborhoods and nearby suburbs",
    heroTitle: "Appliance Repair in Charlotte, NC",
    heroDescription:
      "For appliance repair in Charlotte, start with the ZIP where the appliance is installed. We also take requests for Mint Hill and Steele Creek. Tell us if you need more than one unit checked at the same address.",
    metaTitle: "Appliance Repair in Charlotte, NC | DAPL Appliance Repair",
    metaDescription:
      "Need appliance repair in Charlotte, NC? DAPL Appliance Repair serves Charlotte homes and nearby areas with responsive scheduling and practical repair guidance.",
    keywords: [
      "appliance repair Charlotte NC",
      "Charlotte appliance repair",
      "refrigerator repair Charlotte",
      "washer dryer repair Charlotte",
      "DAPL Appliance Repair Charlotte",
    ],
    introTitle: "Local appliance repair help across Charlotte",
    introText:
      "Charlotte service calls can range from older laundry rooms in established neighborhoods to newer kitchen appliances in growing residential communities. We focus on practical diagnostics, clear communication, and repair guidance that helps you decide what makes sense for the appliance.",
    localNotes: [
      "Useful for homes across Charlotte and nearby Mecklenburg County communities",
      "Good fit for kitchen, laundry, cooling, and select light commercial refrigeration requests",
      "Scheduling depends on the address, technician route, and appointment availability",
    ],
    commonNeeds: [
      {
        title: "Refrigerators not cooling during hot weather",
        text:
          "Charlotte kitchens can get warm fast in summer, so we check cooling loss, airflow, door seals, and ice maker symptoms before recommending the next step.",
      },
      {
        title: "Washers that will not drain, spin, or finish cycles",
        text:
          "Tell us if water is left in the tub, the washer shakes during spin, or an error code appears so we can prepare for common drain and balance checks.",
      },
      {
        title: "Dryers taking too long to dry clothes",
        text:
          "Long dry times often point to heat, airflow, venting, or sensor issues. We ask what the dryer is doing so the visit starts with the right checks.",
      },
      {
        title: "Dishwashers leaking or leaving dishes dirty",
        text:
          "Leaks, standing water, and poor cleaning can come from different areas, so we narrow down door, drain, spray arm, and cycle symptoms first.",
      },
      {
        title: "Ovens and cooktops with heating or control issues",
        text:
          "Whether the problem is weak heat, uneven baking, ignition trouble, or a control panel issue, we help confirm what is practical to inspect.",
      },
      {
        title: "Freezers, ice machines, and wine coolers with temperature trouble",
        text:
          "For cooling equipment, we look at temperature swings, frost, noise, leaks, and control behavior before suggesting a repair path.",
      },
    ],
    serviceHighlights: sharedHighlights,
    nearbyCities: ["Mint Hill", "Matthews", "Steele Creek", "Concord"],
    faqs: [
      { question: "Can my Charlotte ZIP show a smaller community?", answer: "Yes. Our coverage list also includes Mint Hill for 28227 and Steele Creek for 28273 and 28278. Choose the location of the appliance. You can still enter Charlotte as the mailing city on the service address." },
      {
        question: "Can I book service for more than one appliance in Charlotte?",
        answer:
          "Yes. If you have multiple appliances acting up, include the details in your request so we can plan the visit properly and confirm what can be reviewed during the appointment.",
      },
      {
        question: "Do you handle same-day appliance repair in Charlotte?",
        answer:
          "Same-day service is available when the route and schedule allow it. For urgent appliance problems, calling directly is usually the fastest way to check availability.",
      },
    ],
  },
  {
    slug: "appliance-repair-greensboro-nc",
    city: "Greensboro",
    state: "NC",
    countyOrArea: "Guilford County",
    nearbyLabel: "Greensboro, High Point, and nearby Triad communities",
    heroTitle: "Appliance Repair in Greensboro, NC",
    heroDescription:
      "Book a Greensboro visit for a refrigerator losing its chill, a washer stuck on rinse or another appliance problem. We check your street address against our Piedmont Triad route before confirming a time.",
    metaTitle: "Appliance Repair in Greensboro, NC | DAPL Appliance Repair",
    metaDescription:
      "Need appliance repair in Greensboro, NC? Book an in-home visit for refrigerator, washer or dryer trouble. DAPL can also check ovens and dishwashers.",
    keywords: [
      "appliance repair Greensboro NC",
      "Greensboro appliance repair",
      "refrigerator repair Greensboro",
      "washer repair Greensboro NC",
      "dryer repair Greensboro NC",
      "DAPL Appliance Repair Greensboro",
    ],
    introTitle: "Local appliance repair help across Greensboro",
    introText:
      "Greensboro service calls can include busy family kitchens, laundry rooms, refrigerators, and cooling equipment across Guilford County. We focus on practical diagnostics, clear communication, and scheduling that is confirmed by address and route availability.",
    localNotes: [
      "Helpful for Greensboro homes and nearby Guilford County communities",
      "Good fit for kitchen, laundry, freezer, and cooling appliance requests",
      "Appointment timing depends on the service address and Triad route",
    ],
    commonNeeds: [
      {
        title: "Refrigerators not cooling or leaking",
        text:
          "For Greensboro refrigerator calls, we ask when cooling changed, whether the freezer is affected, and if there is frost, water, or unusual noise.",
      },
      {
        title: "Washers that will not drain, spin, or finish cycles",
        text:
          "Details about standing water, error codes, shaking, and where the cycle stops help us prepare for the right drain, balance, or control checks.",
      },
      {
        title: "Dryers taking too long or not heating",
        text:
          "Long dry times can involve heat, airflow, venting, or sensor issues. We ask what the dryer is doing before recommending the next step.",
      },
      {
        title: "Dishwashers leaking or leaving dishes dirty",
        text:
          "Leaks, standing water, and poor cleaning can come from different areas, so we narrow down door, drain, spray arm, and cycle symptoms first.",
      },
      {
        title: "Ovens and cooktops with heating trouble",
        text:
          "Weak heat, uneven cooking, ignition failure, and a burner that will not start each point to different checks during the visit.",
      },
      {
        title: "Freezers, ice machines, and wine coolers with temperature issues",
        text:
          "For cooling equipment, we look at temperature swings, frost, noise, leaks, and control behavior before suggesting a practical repair path.",
      },
    ],
    serviceHighlights: sharedHighlights,
    nearbyCities: ["Winston-Salem", "Charlotte", "Mint Hill"],
    faqs: [
      { question: "Which Greensboro ZIP codes can I check online?", answer: "Use 27401, 27403, 27405, 27406, 27407, 27408, 27409 or 27410. If the property is in nearby Jamestown, look up 27282 instead. We confirm the actual stop before setting a time." },
      {
        question: "Can I book same-day appliance repair in Greensboro?",
        answer:
          "Same-day appointments may be available when the route allows. Calling or sending the service address is the fastest way to confirm timing.",
      },
      {
        question: "What appliances do you repair in Greensboro?",
        answer:
          "We help with many common refrigerators, washers, dryers, dishwashers, ovens, cooktops, freezers, ice machines, wine coolers, and select commercial refrigeration issues.",
      },
    ],
  },
  {
    slug: "appliance-repair-winston-salem-nc",
    city: "Winston-Salem",
    state: "NC",
    countyOrArea: "Forsyth County",
    nearbyLabel: "Winston-Salem, Clemmons, and nearby Triad communities",
    heroTitle: "Appliance Repair in Winston-Salem, NC",
    heroDescription:
      "Tell us what stopped working at your Winston-Salem home. For a washer that won’t drain or a dryer that leaves towels damp, include the cycle name and your Forsyth County service address.",
    metaTitle: "Appliance Repair in Winston-Salem, NC | DAPL",
    metaDescription:
      "Schedule appliance repair in Winston-Salem, NC. DAPL checks kitchen and laundry appliances at home and explains your options before starting repairs.",
    keywords: [
      "appliance repair Winston-Salem NC",
      "Winston-Salem appliance repair",
      "refrigerator repair Winston-Salem",
      "washer repair Winston-Salem NC",
      "dryer repair Winston-Salem NC",
      "DAPL Appliance Repair Winston-Salem",
    ],
    introTitle: "Practical appliance repair for Winston-Salem homes",
    introText:
      "Winston-Salem service calls can range from kitchen and laundry problems to refrigerators, freezers, and other cooling equipment. Share the appliance symptoms and address so we can confirm coverage and the most practical appointment window.",
    localNotes: [
      "Helpful for Winston-Salem homes and nearby Forsyth County communities",
      "Good fit for kitchen, laundry, freezer, and cooling appliance requests",
      "Coverage and same-day timing depend on the service address and route",
    ],
    commonNeeds: [
      {
        title: "Refrigerators warming up or making unusual noise",
        text:
          "We ask whether the fresh-food section, freezer, or ice maker is affected and whether frost, water, or fan noise appeared first.",
      },
      {
        title: "Washers stopping before the cycle is complete",
        text:
          "Tell us if the washer leaves water, will not spin, shakes, or shows an error code so we can narrow down drain, balance, and control symptoms.",
      },
      {
        title: "Dryers running without enough heat",
        text:
          "A dryer can tumble normally while still failing to dry. We ask about heat, airflow, cycle length, and any burning smell before scheduling.",
      },
      {
        title: "Dishwashers not draining or cleaning properly",
        text:
          "Standing water, poor cleaning, and unusual sounds can involve the filter, pump, spray arms, or drain path and need a focused look.",
      },
      {
        title: "Ovens and cooktops with heating or ignition issues",
        text:
          "Slow preheat, uneven cooking, failed ignition, and a dead burner can have different causes, so we ask which symptom is most obvious.",
      },
      {
        title: "Freezers and wine coolers losing temperature",
        text:
          "Cooling problems can affect food or bottle storage quickly, so we collect temperature, frost, leak, noise, and control details before scheduling.",
      },
    ],
    serviceHighlights: sharedHighlights,
    nearbyCities: ["Greensboro", "Charlotte", "Huntersville"],
    faqs: [
      { question: "Can I request repair for a Winston-Salem property from another city?", answer: "Use the ZIP at the property. Our Winston-Salem list covers 27101, 27103, 27104, 27105, 27106, 27107 and 27127. Tell us who can let the technician in and who will approve the estimate." },
      {
        question: "Is same-day appliance repair available in Winston-Salem?",
        answer:
          "Same-day service may be available depending on the route and appointment schedule. Calling directly is the fastest way to check.",
      },
      {
        question: "What should I include when requesting service in Winston-Salem?",
        answer:
          "Include the appliance type, brand if known, symptoms, and service address. That helps us prepare and confirm the best available appointment time.",
      },
    ],
  },
  {
    slug: "appliance-repair-matthews-nc",
    city: "Matthews",
    state: "NC",
    countyOrArea: "southeast Charlotte area",
    nearbyLabel: "Matthews, Stallings, and southeast Charlotte",
    heroTitle: "Appliance Repair in Matthews, NC",
    heroDescription:
      "We take appliance repair requests in Matthews for 28104 and 28105. If your dishwasher leaves water in the tub, let us know whether it was there when the cycle ended or appeared later.",
    metaTitle: "Appliance Repair in Matthews, NC | DAPL Appliance Repair",
    metaDescription:
      "DAPL Appliance Repair serves Matthews, NC with appliance repair for refrigerators, washers, dryers, dishwashers, ovens, cooktops, and more.",
    keywords: [
      "appliance repair Matthews NC",
      "Matthews NC appliance repair",
      "refrigerator repair Matthews NC",
      "washer repair Matthews NC",
      "dryer repair Matthews NC",
    ],
    introTitle: "Responsive appliance repair for Matthews homes",
    introText:
      "Matthews homeowners often need fast help without a complicated service process. Whether the problem is a refrigerator losing temperature, a washer stuck mid-cycle, or a dishwasher leak, we help narrow down the issue and explain the practical repair path.",
    localNotes: [
      "Convenient for homeowners in Matthews and nearby southeast Charlotte neighborhoods",
      "Helpful for both kitchen and laundry appliance issues",
      "Appointment timing depends on technician route and same-day availability",
    ],
    commonNeeds: [
      {
        title: "Refrigerators not holding a steady temperature",
        text:
          "For Matthews homes, we ask when the temperature started changing, whether the freezer is affected, and if there is frost, water, or fan noise.",
      },
      {
        title: "Dishwashers leaking near cabinets or flooring",
        text:
          "A leak near cabinets needs a careful look at the door seal, drain area, supply line, and cycle timing so the damage does not spread.",
      },
      {
        title: "Washers making noise or failing to drain",
        text:
          "Noise and drainage problems can come from load balance, pump, hose, or internal wear. A few symptom details help us plan the visit.",
      },
      {
        title: "Dryers heating weakly or running too long",
        text:
          "We check whether the dryer is heating at all, cycling off too soon, or struggling with airflow before explaining the likely repair options.",
      },
      {
        title: "Ovens baking unevenly",
        text:
          "Uneven baking can involve temperature sensors, elements, igniters, or controls, so we start with how the oven behaves during normal cooking.",
      },
      {
        title: "Cooktops with ignition or burner problems",
        text:
          "For gas or electric cooktop issues, we ask which burner is affected and whether the problem is ignition, heat level, or startup failure.",
      },
    ],
    serviceHighlights: sharedHighlights,
    nearbyCities: ["Stallings", "Mint Hill", "Indian Trail", "Charlotte"],
    faqs: [
      { question: "Which Matthews ZIP should I enter?", answer: "Both 28104 and 28105 are listed for Matthews. Several communities share 28104. Pick the one where the appliance is located and include the complete street address." },
      {
        question: "What appliances do you repair in Matthews?",
        answer:
          "We help with many common refrigerator, washer, dryer, dishwasher, oven, cooktop, freezer, ice machine, wine cooler, and select commercial refrigeration problems.",
      },
      {
        question: "Can you come to Matthews the same day?",
        answer:
          "Same-day appointments may be available when scheduling allows. Call or send the service address so we can confirm the best available time.",
      },
    ],
  },
  {
    slug: "appliance-repair-huntersville-nc",
    city: "Huntersville",
    state: "NC",
    countyOrArea: "north Charlotte area",
    nearbyLabel: "Huntersville, Lake Norman, and north Charlotte",
    heroTitle: "Appliance Repair in Huntersville, NC",
    heroDescription:
      "Need a technician in Huntersville? Send the 28078 installation address and the appliance model. For a second refrigerator near Lake Norman, specify which unit is losing temperature.",
    metaTitle: "Appliance Repair in Huntersville, NC | DAPL Appliance Repair",
    metaDescription:
      "Washer stuck mid-cycle or fridge running warm? Book appliance repair in Huntersville, NC with DAPL and share the symptoms before your visit.",
    keywords: [
      "appliance repair Huntersville NC",
      "Huntersville appliance repair",
      "refrigerator repair Huntersville",
      "washer repair Huntersville",
      "dryer repair Huntersville",
    ],
    introTitle: "Appliance repair for Huntersville and north Charlotte",
    introText:
      "Huntersville service requests often involve busy family kitchens, laundry rooms, and cooling appliances that need a clear diagnosis quickly. We help identify likely failure points and explain whether repair is the practical next step.",
    localNotes: [
      "Useful for homes in Huntersville and the north Charlotte / Lake Norman corridor",
      "Good fit for kitchen, laundry, freezer, and wine cooler issues",
      "Route availability can vary by day, especially around Lake Norman-area calls",
    ],
    commonNeeds: [
      {
        title: "French door refrigerators not cooling properly",
        text:
          "Huntersville refrigerator calls often involve cooling loss, ice maker trouble, or water leaks, so brand and model details help us prepare.",
      },
      {
        title: "Washers stopping before the cycle completes",
        text:
          "If the washer pauses, locks, drains repeatedly, or shows a code, those details help us separate control, drain, and balance problems.",
      },
      {
        title: "Dryers running but not drying clothes well",
        text:
          "When the drum turns but clothes stay damp, we look at heat, airflow, sensors, and vent-related symptoms before recommending work.",
      },
      {
        title: "Dishwashers not draining after the wash",
        text:
          "Standing water after a cycle can point to the drain path, pump, filter area, or installation conditions, so we ask what happens at the end of the wash.",
      },
      {
        title: "Wine coolers with unstable temperatures",
        text:
          "For wine storage, small temperature swings matter. We ask about setpoint, actual temperature, noise, and how often the unit runs.",
      },
      {
        title: "Freezers building frost or losing cold air",
        text:
          "Frost, soft food, or a constantly running freezer can involve seals, airflow, defrost behavior, or controls that need a focused check.",
      },
    ],
    serviceHighlights: sharedHighlights,
    nearbyCities: ["Cornelius", "Davidson", "Charlotte", "Concord"],
    faqs: [
      { question: "Which ZIP do I use for a Lake Norman property?", answer: "For a Huntersville installation, check 28078. A nearby property in Cornelius uses 28031 in our directory. If you manage both, identify each address separately so the visits can be planned correctly." },
      {
        question: "Do you help with Lake Norman-area appliance issues?",
        answer:
          "We handle many calls around the north Charlotte and Lake Norman corridor. Send the address and appliance details so we can confirm coverage.",
      },
      {
        question: "What should I include when requesting service in Huntersville?",
        answer:
          "Include the appliance type, brand if known, symptoms, and service address. That helps us prepare and confirm appointment availability.",
      },
    ],
  },
  {
    slug: "appliance-repair-fort-mill-sc",
    city: "Fort Mill",
    state: "SC",
    countyOrArea: "York County",
    nearbyLabel: "Fort Mill, Tega Cay, and south Charlotte",
    heroTitle: "Appliance Repair in Fort Mill, SC",
    heroDescription:
      "Request kitchen or laundry service in Fort Mill, SC. If a washer and dryer both need attention, list them together so we can check the time needed at your address.",
    metaTitle: "Appliance Repair in Fort Mill, SC | DAPL Appliance Repair",
    metaDescription:
      "Request appliance repair in Fort Mill, SC for a leaking dishwasher, noisy fridge or dryer that runs cold. Send your address to confirm availability.",
    keywords: [
      "appliance repair Fort Mill SC",
      "Fort Mill appliance repair",
      "refrigerator repair Fort Mill",
      "washer repair Fort Mill SC",
      "dryer repair Fort Mill SC",
    ],
    introTitle: "Appliance repair help for Fort Mill homeowners",
    introText:
      "Fort Mill sits just across the state line, so service timing matters. We keep the request process clear: tell us what appliance is acting up, share the address, and we will confirm the most practical scheduling option.",
    localNotes: [
      "Helpful for Fort Mill, nearby York County addresses, and south Charlotte-area homes",
      "Good fit for laundry, kitchen, and cooling appliance requests",
      "Coverage and timing depend on route availability for South Carolina calls",
    ],
    commonNeeds: [
      {
        title: "Refrigerators warming up or leaking water",
        text:
          "For Fort Mill homes, we ask whether the fresh food section, freezer, or ice maker is affected so the cooling problem is easier to narrow down.",
      },
      {
        title: "Washers not draining or shaking heavily",
        text:
          "Heavy shaking, leftover water, or spin failure can have different causes. Load behavior and cycle timing help us start in the right place.",
      },
      {
        title: "Dryers taking multiple cycles to dry",
        text:
          "If towels or heavy loads need repeated cycles, we look at heating performance, airflow, lint path, and sensor behavior during the visit.",
      },
      {
        title: "Dishwashers leaking around the door",
        text:
          "Door leaks can involve gasket wear, leveling, spray pattern, or loading conditions, so we ask when during the cycle the water appears.",
      },
      {
        title: "Ovens not reaching the right temperature",
        text:
          "Temperature complaints need more than a quick guess. We ask whether the oven preheats slowly, overshoots, or bakes unevenly.",
      },
      {
        title: "Freezers and wine coolers with cooling loss",
        text:
          "Cooling loss in storage units can affect food or bottles quickly, so we focus on temperature, fan noise, frost, and control symptoms.",
      },
    ],
    serviceHighlights: sharedHighlights,
    nearbyCities: ["Tega Cay", "Indian Land", "Rock Hill", "Steele Creek"],
    faqs: [
      { question: "Which Fort Mill ZIP codes overlap with neighboring towns?", answer: "Fort Mill is listed for 29707, 29708 and 29715. The first two also cover Indian Land and Tega Cay respectively. Select the location of the repair and include your South Carolina street address." },
      {
        question: "Can you handle both kitchen and laundry appliance repairs in Fort Mill?",
        answer:
          "Yes. We help with many common refrigerator, washer, dryer, dishwasher, oven, cooktop, freezer, and related cooling appliance issues.",
      },
      {
        question: "Is same-day service available in Fort Mill?",
        answer:
          "Same-day service may be available depending on the day, route, and appointment schedule. Calling directly is the fastest way to check.",
      },
    ],
  },
  {
    slug: "appliance-repair-waxhaw-nc",
    city: "Waxhaw",
    state: "NC",
    countyOrArea: "Union County",
    nearbyLabel: "Waxhaw, Marvin, and south Charlotte suburbs",
    heroTitle: "Appliance Repair in Waxhaw, NC",
    heroDescription:
      "For a built-in oven or refrigerator in Waxhaw, include the manufacturer and a note about the cabinet opening. We check 28173 addresses in Waxhaw and Marvin before scheduling.",
    metaTitle: "Appliance Repair in Waxhaw, NC | DAPL Appliance Repair",
    metaDescription:
      "Book in-home appliance repair in Waxhaw, NC. Tell DAPL about your oven, refrigerator or washer problem and ask about the next available appointment.",
    keywords: [
      "appliance repair Waxhaw NC",
      "Waxhaw appliance repair",
      "refrigerator repair Waxhaw",
      "washer repair Waxhaw",
      "dryer repair Waxhaw",
    ],
    introTitle: "Careful appliance repair guidance for Waxhaw homes",
    introText:
      "Waxhaw homes often have larger kitchens, busy laundry setups, and built-in appliances where a rushed guess can become expensive. We focus on diagnosis first, then clear repair guidance before major decisions.",
    localNotes: [
      "Useful for Waxhaw, Marvin, and nearby Union County homes",
      "Good fit for built-in kitchen appliances, laundry equipment, and cooling appliances",
      "Scheduling depends on the address and route availability",
    ],
    commonNeeds: [
      {
        title: "Built-in refrigerators or wine coolers with cooling trouble",
        text:
          "Waxhaw homes often have built-in cooling appliances, so we ask about airflow, cabinet fit, temperature swings, and any recent changes.",
      },
      {
        title: "Dishwashers leaking near cabinetry",
        text:
          "A dishwasher leak near custom cabinets needs quick attention. We look at door, drain, supply, and cycle symptoms before giving guidance.",
      },
      {
        title: "Washers creating vibration or drainage issues",
        text:
          "Vibration and drainage problems can be related or separate. We ask about load size, floor movement, water left inside, and error codes.",
      },
      {
        title: "Dryers with weak heat or airflow concerns",
        text:
          "Weak heat can come from the dryer itself or restricted airflow. We use your symptoms to decide what should be checked first.",
      },
      {
        title: "Ovens and cooktops with uneven heating",
        text:
          "Uneven cooking, burner problems, or slow preheat can involve several parts, so we ask which cooking mode or burner is affected.",
      },
      {
        title: "Freezers not holding temperature consistently",
        text:
          "Freezer temperature swings can show up as frost, soft food, or constant running. Those details help us assess the likely failure point.",
      },
    ],
    serviceHighlights: sharedHighlights,
    nearbyCities: ["Weddington", "Indian Land", "Stallings", "Matthews"],
    faqs: [
      { question: "Will a Marvin property come up under Waxhaw?", answer: "Waxhaw and Marvin both appear for 28173. For a built-in appliance, include the installation address and whether there is a cabinet panel on the front. That helps us check both the route and the unit." },
      {
        question: "Do you work on built-in kitchen appliances in Waxhaw homes?",
        answer:
          "We help with many common built-in and freestanding appliance issues. Share the appliance type, brand, and symptoms so we can confirm the best next step.",
      },
      {
        question: "How do I schedule appliance repair in Waxhaw?",
        answer:
          "Call or submit the form with your address, appliance type, and symptoms. We will confirm availability and practical scheduling options.",
      },
    ],
  },
  {
    slug: "appliance-repair-concord-nc",
    city: "Concord",
    state: "NC",
    countyOrArea: "Cabarrus County",
    nearbyLabel: "Concord, Harrisburg, and northeast Charlotte",
    heroTitle: "Appliance Repair in Concord, NC",
    heroDescription:
      "A washer that stops before spinning and one that finishes with wet clothes need different checks. Describe the last cycle and enter the Concord street ZIP, 28025 or 28027, to request service.",
    metaTitle: "Appliance Repair in Concord, NC | DAPL Appliance Repair",
    metaDescription:
      "Need appliance repair in Concord, NC? DAPL Appliance Repair helps with refrigerator, washer, dryer, dishwasher, oven, cooktop, and cooling appliance issues.",
    keywords: [
      "appliance repair Concord NC",
      "Concord appliance repair",
      "refrigerator repair Concord NC",
      "washer repair Concord",
      "dryer repair Concord",
    ],
    introTitle: "Appliance repair support for Concord-area homes",
    introText:
      "Concord service calls often come from fast-growing neighborhoods where appliance downtime can disrupt the whole day. We help identify common failure points and provide straightforward recommendations before you commit to a repair.",
    localNotes: [
      "Helpful for Concord, Harrisburg, and northeast Charlotte-area homes",
      "Good fit for kitchen, laundry, freezer, and refrigerator problems",
      "Availability depends on the route and the service address",
    ],
    commonNeeds: [
      {
        title: "Refrigerators leaking or running warm",
        text:
          "In Concord-area homes, refrigerator leaks and warm sections often need checks around cooling, drain paths, ice makers, and door seals.",
      },
      {
        title: "Washers stuck on drain or spin cycles",
        text:
          "If the washer repeats a cycle, refuses to spin, or leaves water inside, we ask about codes and timing to prepare for drain and control checks.",
      },
      {
        title: "Dryers overheating or taking too long",
        text:
          "Overheating and long dry times both deserve attention because airflow, sensors, and heating parts can affect performance and safety.",
      },
      {
        title: "Dishwashers not cleaning or not draining",
        text:
          "Poor cleaning and drain trouble can overlap. We look at water level, spray action, filters, and drain behavior before recommending work.",
      },
      {
        title: "Ovens and cooktops with startup problems",
        text:
          "Startup failures can involve ignition, controls, elements, or power, so we ask what lights up, clicks, heats, or stays completely off.",
      },
      {
        title: "Ice machines or freezers with cooling issues",
        text:
          "For ice and freezer problems, we ask about production, temperature, frost, water supply, and unusual sounds to narrow the visit.",
      },
    ],
    serviceHighlights: sharedHighlights,
    nearbyCities: ["Harrisburg", "Charlotte", "Huntersville", "Mint Hill"],
    faqs: [
      { question: "Can I book a visit using a Concord mailing box?", answer: "We need the street address of the appliance. For Concord the online service check accepts 28025 and 28027. If you receive mail at 28026, use the ZIP of the physical property instead." },
      {
        question: "Can you repair laundry appliances in Concord?",
        answer:
          "Yes. We help with many washer and dryer issues, including drainage problems, spin trouble, weak heat, long dry times, and startup failures.",
      },
      {
        question: "What is the fastest way to check Concord availability?",
        answer:
          "Call directly or submit the form with your address and appliance details. That gives us the information needed to confirm the route.",
      },
    ],
  },
  {
    slug: "appliance-repair-cornelius-nc",
    city: "Cornelius",
    state: "NC",
    countyOrArea: "Lake Norman area",
    nearbyLabel: "Cornelius, Lake Norman, and Huntersville",
    heroTitle: "Appliance Repair in Cornelius, NC",
    heroDescription:
      "Request repair for a wine cooler, freezer or household appliance in Cornelius. For a second home or rental in 28031, tell us who can meet the technician and authorize the work.",
    metaTitle: "Appliance Repair in Cornelius, NC | DAPL Appliance Repair",
    metaDescription:
      "Need appliance repair in Cornelius, NC? DAPL Appliance Repair helps with kitchen, laundry, cooling, freezer, and wine cooler issues near Lake Norman.",
    keywords: [
      "appliance repair Cornelius NC",
      "Cornelius appliance repair",
      "refrigerator repair Cornelius",
      "wine cooler repair Cornelius",
      "dryer repair Cornelius",
    ],
    introTitle: "Appliance repair for Cornelius and Lake Norman homes",
    introText:
      "Cornelius homes often include busy kitchens, garage freezers, wine storage, and laundry setups that need dependable performance. We help diagnose the issue and explain the repair path in plain language.",
    localNotes: [
      "Useful for Cornelius and nearby Lake Norman-area addresses",
      "Good fit for refrigerators, freezers, wine coolers, laundry, and kitchen appliance issues",
      "Route timing can vary based on north Charlotte and Lake Norman scheduling",
    ],
    commonNeeds: [
      {
        title: "Wine coolers not holding the correct temperature",
        text:
          "Cornelius and Lake Norman homes often rely on wine storage, so we ask about set temperature, actual readings, airflow, and noise.",
      },
      {
        title: "Refrigerators with ice maker or cooling problems",
        text:
          "Ice maker trouble, water leaks, and weak cooling can be connected, so we collect brand and symptom details before the appointment.",
      },
      {
        title: "Freezers frosting up or warming",
        text:
          "Frost buildup or soft food can point to seal, airflow, defrost, or temperature control issues that need a targeted inspection.",
      },
      {
        title: "Dryers taking too long to dry",
        text:
          "We ask whether the dryer heats, how long loads take, and whether the vent path has changed so airflow and heat checks are focused.",
      },
      {
        title: "Washers leaking or failing to drain",
        text:
          "Leaks and drain failure can come from hoses, pumps, seals, or cycle behavior. A few details help us avoid guessing on arrival.",
      },
      {
        title: "Dishwashers and ovens with performance issues",
        text:
          "For kitchen performance problems, we ask what changed first: cleaning, draining, heating, control response, or cooking results.",
      },
    ],
    serviceHighlights: sharedHighlights,
    nearbyCities: ["Huntersville", "Davidson", "Charlotte", "Concord"],
    faqs: [
      { question: "How do I identify a particular unit at a Cornelius property?", answer: "For 28031, include the building and unit along with the street address. If there are two wine coolers, tell us which room has the affected one and give its model separately." },
      {
        question: "Do you repair wine coolers and freezers in Cornelius?",
        answer:
          "Yes. We help with many common wine cooler, freezer, and refrigerator cooling issues. Share the brand and symptoms if you know them.",
      },
      {
        question: "Can I request service for a Cornelius rental or second home?",
        answer:
          "Yes. Include the service address, contact information, and access details so we can coordinate the appointment properly.",
      },
    ],
  },
  {
    slug: "appliance-repair-davidson-nc",
    city: "Davidson",
    state: "NC",
    countyOrArea: "Lake Norman area",
    nearbyLabel: "Davidson, Cornelius, and north Charlotte",
    heroTitle: "Appliance Repair in Davidson, NC",
    heroDescription:
      "If you’re weighing repair against replacement in Davidson, include the appliance age and any earlier repairs. For a built-in cooler, the fit of a replacement can matter as much as the price of the part.",
    metaTitle: "Appliance Repair in Davidson, NC | DAPL Appliance Repair",
    metaDescription:
      "Looking for appliance repair in Davidson, NC? Get help with a freezer that builds up frost or a washer that will not drain. Schedule a visit online.",
    keywords: [
      "appliance repair Davidson NC",
      "Davidson appliance repair",
      "refrigerator repair Davidson",
      "washer repair Davidson",
      "wine cooler repair Davidson",
    ],
    introTitle: "Clear appliance repair guidance for Davidson homes",
    introText:
      "Davidson homeowners often want a careful answer before deciding whether an appliance is worth repairing. We inspect the symptoms, explain the likely cause, and help you understand the practical next step.",
    localNotes: [
      "Helpful for Davidson and nearby north Mecklenburg / Lake Norman addresses",
      "Good fit for refrigerators, dishwashers, laundry appliances, freezers, and wine coolers",
      "Appointment availability depends on the route and service address",
    ],
    commonNeeds: [
      {
        title: "Refrigerators making noise or cooling unevenly",
        text:
          "Davidson calls often start with a new noise, warm shelves, or ice maker trouble. We ask where the issue shows up first.",
      },
      {
        title: "Dishwashers leaving residue or not draining",
        text:
          "Residue, standing water, or odor can point to wash action, filters, drain flow, or cycle settings that need a practical check.",
      },
      {
        title: "Washers stopping mid-cycle",
        text:
          "A washer that stops mid-cycle may be reacting to balance, drain, lid lock, control, or motor symptoms, so timing matters.",
      },
      {
        title: "Dryers with weak heat or airflow trouble",
        text:
          "Weak heat and poor airflow can make laundry pile up fast. We ask how long drying takes and whether heat is present at all.",
      },
      {
        title: "Wine coolers with control or temperature problems",
        text:
          "For wine coolers, we ask about display behavior, fan noise, actual temperature, and whether the unit is built in or freestanding.",
      },
      {
        title: "Ovens and cooktops not heating consistently",
        text:
          "If heat changes during cooking or only one burner fails, those details help us focus on the right control, element, or ignition checks.",
      },
    ],
    serviceHighlights: sharedHighlights,
    nearbyCities: ["Cornelius", "Huntersville", "Concord", "Charlotte"],
    faqs: [
      { question: "Should I use Davidson or Mooresville for the service address?", answer: "Check 28036 for Davidson or 28115 for Mooresville. If your billing address and the property differ, the technician needs the address where the appliance is installed." },
      {
        question: "Can you help decide whether to repair or replace an appliance?",
        answer:
          "Yes. We focus on practical recommendations based on the symptoms, appliance condition, age, and likely repair path.",
      },
      {
        question: "Do you handle refrigerator and wine cooler calls in Davidson?",
        answer:
          "Yes. We help with many common refrigerator, freezer, and wine cooler issues, including cooling loss, leaks, noise, and controls.",
      },
    ],
  },
  {
    slug: "appliance-repair-weddington-nc",
    city: "Weddington",
    state: "NC",
    countyOrArea: "Union County",
    nearbyLabel: "Weddington, Waxhaw, and southeast Charlotte suburbs",
    heroTitle: "Appliance Repair in Weddington, NC",
    heroDescription:
      "We review built-in and freestanding appliance repairs in Weddington. For a double oven, tell us which cavity is affected and whether both sections share a control panel.",
    metaTitle: "Appliance Repair in Weddington, NC | DAPL Appliance Repair",
    metaDescription:
      "For appliance repair in Weddington, NC, request an in-home diagnosis from DAPL. Get help with uneven oven heat, dryer issues or poor cooling.",
    keywords: [
      "appliance repair Weddington NC",
      "Weddington appliance repair",
      "refrigerator repair Weddington",
      "washer repair Weddington",
      "oven repair Weddington",
    ],
    introTitle: "Appliance repair for Weddington-area homes",
    introText:
      "Weddington homes often include high-use kitchen appliances, larger laundry setups, and cooling equipment where a clear diagnosis matters. We keep the process direct, practical, and focused on the best next step.",
    localNotes: [
      "Useful for Weddington, Waxhaw, and nearby Union County homes",
      "Good fit for kitchen, laundry, refrigerator, freezer, and wine cooler issues",
      "Scheduling depends on service address and route availability",
    ],
    commonNeeds: [
      {
        title: "Refrigerators and freezers losing temperature",
        text:
          "For Weddington homes, we ask which section is warming, whether frost is present, and if the compressor or fans sound different.",
      },
      {
        title: "Built-in dishwashers leaking or not cleaning",
        text:
          "Built-in dishwasher issues can affect surrounding cabinetry, so we look at leak location, wash quality, drain behavior, and door fit.",
      },
      {
        title: "Washers vibrating or failing to drain",
        text:
          "Vibration, drain failure, and spin problems can have different causes. Cycle timing and floor movement help guide the inspection.",
      },
      {
        title: "Dryers taking too long to finish loads",
        text:
          "Long dry times usually mean something is limiting heat, airflow, or sensing. We ask what loads are affected and whether heat is weak.",
      },
      {
        title: "Ovens and cooktops with heating problems",
        text:
          "For heating complaints, we ask whether the issue affects preheat, baking results, one burner, or the whole cooking surface.",
      },
      {
        title: "Wine coolers with unstable storage temperatures",
        text:
          "Wine cooler temperature swings are easier to diagnose when we know the setpoint, actual reading, installation type, and noise pattern.",
      },
    ],
    serviceHighlights: sharedHighlights,
    nearbyCities: ["Waxhaw", "Stallings", "Indian Trail", "Indian Land"],
    faqs: [
      { question: "My mailing label says Matthews. Can I still select Weddington?", answer: "Yes. Select Weddington under 28104 if that is where the appliance is installed. Include the street address as it appears on your mail and any separate entrance instructions." },
      {
        question: "Can you repair built-in kitchen appliances in Weddington homes?",
        answer:
          "We help with many common built-in and freestanding appliance issues. Send the appliance type, brand, and symptoms so we can confirm the best next step.",
      },
      {
        question: "How should I request a Weddington appointment?",
        answer:
          "Call or submit the form with your service address, appliance type, symptoms, and preferred date. We will confirm availability.",
      },
    ],
  },
  {
    slug: "appliance-repair-mint-hill-nc",
    city: "Mint Hill",
    state: "NC",
    countyOrArea: "Mecklenburg County",
    nearbyLabel: "Mint Hill, Matthews, and east Charlotte",
    heroTitle: "Appliance Repair in Mint Hill, NC",
    heroDescription:
      "DAPL is based in Mint Hill. If you found water between the refrigerator and dishwasher, describe when it appeared. We can review both units on your 28227 service request.",
    metaTitle: "Appliance Repair in Mint Hill, NC | DAPL Appliance Repair",
    metaDescription:
      "Need appliance repair in Mint Hill, NC? DAPL Appliance Repair serves Mint Hill and nearby east Charlotte-area homes with practical appliance repair help.",
    keywords: [
      "appliance repair Mint Hill NC",
      "Mint Hill appliance repair",
      "refrigerator repair Mint Hill",
      "washer repair Mint Hill",
      "dryer repair Mint Hill",
    ],
    introTitle: "Local appliance repair help from Mint Hill",
    introText:
      "Mint Hill is our home base, so this area is a natural fit for kitchen, laundry, and cooling appliance service. We focus on clear communication, practical diagnostics, and scheduling that fits the route.",
    localNotes: [
      "Helpful for Mint Hill and ZIP 28227 service requests",
      "Convenient for nearby Matthews, east Charlotte, and Union County routes",
      "Good fit for same-day requests when the schedule allows",
    ],
    commonNeeds: [
      { title: "Ice drops but water does not dispense", text: "If the refrigerator still makes ice, describe what happens at the water paddle and whether delivery changed after a filter replacement." },
      { title: "Dishwasher stops after filling", text: "A full tub and a closed detergent cup are useful clues. Was there any washing sound between the fill and the pause?" },
      { title: "Dryer runs past the displayed finish time", text: "Mention the cycle name and whether the display adds minutes or the drum keeps tumbling after the end signal." },
    ],
    serviceHighlights: sharedHighlights,
    nearbyCities: ["Charlotte", "Matthews", "Indian Trail", "Harrisburg"],
    faqs: [
      { question: "Which city do I choose for 28227?", answer: "Our coverage list includes both Mint Hill and Charlotte for 28227. Choose the city where the appliance is installed and include the street number so we can check the route from our Mint Hill base." },
      { question: "Can I book a refrigerator and dishwasher together?", answer: "List both in the full request form. If the appliances are next to each other and you found water between them, describe the first wet spot even if you cannot tell which unit leaked." },
      { question: "Does being near the Mint Hill base guarantee a visit today?", answer: "No. Call with your street address and the appliance type. We’ll check the remaining appointments before you plan around a visit." },
    ],
  },
  {
    slug: "appliance-repair-indian-trail-nc",
    city: "Indian Trail",
    state: "NC",
    countyOrArea: "Union County",
    nearbyLabel: "Indian Trail, Lake Park, Stallings, and Monroe",
    heroTitle: "Appliance Repair in Indian Trail, NC",
    heroDescription:
      "For appliance service in Indian Trail or Lake Park, provide the street address in 28079. A brief description of the last spin, bake or cooling cycle helps us prepare for your visit.",
    metaTitle: "Appliance Repair in Indian Trail, NC | DAPL Appliance Repair",
    metaDescription:
      "Dishwasher leaving water behind? DAPL offers appliance repair in Indian Trail, NC for kitchen and laundry problems. Book a service visit online.",
    keywords: [
      "appliance repair Indian Trail NC",
      "Indian Trail appliance repair",
      "refrigerator repair Indian Trail",
      "washer repair Indian Trail",
      "dryer repair Indian Trail",
    ],
    introTitle: "Appliance repair for Indian Trail and nearby Union County",
    introText:
      "Indian Trail service calls often sit on the same southeast route as Matthews, Stallings, and Monroe. Share the address, appliance type, and symptoms so we can confirm the best appointment window.",
    localNotes: [
      "Useful for Indian Trail and ZIP 28079 addresses",
      "Helpful for Lake Park, Stallings, and nearby Union County communities",
      "Route timing depends on schedule, distance, and service address",
    ],
    commonNeeds: [
      { title: "Washer stops with a single heavy item", text: "Compare the last interrupted spin with an ordinary mixed load. Did the tub refill or keep trying to redistribute the load?" },
      { title: "Freezer drawer catches before it closes", text: "Tell us whether the gap is at one corner or across the entire front and where the first patch of frost appeared." },
      { title: "Range display works but bake never starts", text: "Include the selected mode and the last message displayed. Mention if the surface burners still worked at the time." },
    ],
    serviceHighlights: sharedHighlights,
    nearbyCities: ["Matthews", "Stallings", "Monroe", "Weddington"],
    faqs: [
      { question: "My address says Lake Park. Should I select Indian Trail?", answer: "Both appear under 28079. Select Lake Park for a unit there, even if the mailing address says Indian Trail. Include the address where the technician will meet you." },
      { question: "What should I include for a range with a working display?", answer: "Tell us whether Bake, Broil or both failed and whether the surface still worked. A picture of the model label, if already available, helps identify the configuration." },
      { question: "Can I request a specific time in Indian Trail?", answer: "Include the hours when someone can meet us at the property. We check the southeast route before confirming a window." },
    ],
  },
  {
    slug: "appliance-repair-harrisburg-nc",
    city: "Harrisburg",
    state: "NC",
    countyOrArea: "Cabarrus County",
    nearbyLabel: "Harrisburg, Concord, and northeast Charlotte",
    heroTitle: "Appliance Repair in Harrisburg, NC",
    heroDescription:
      "We check Harrisburg appointments along the northeast Charlotte and Concord routes. Include your 28075 address, the appliance type and what changed, even if the unit still runs.",
    metaTitle: "Appliance Repair in Harrisburg, NC | DAPL Appliance Repair",
    metaDescription:
      "Schedule appliance repair in Harrisburg, NC for a noisy washer, slow dryer or refrigerator leak. Share your model number to help DAPL prepare.",
    keywords: [
      "appliance repair Harrisburg NC",
      "Harrisburg appliance repair",
      "refrigerator repair Harrisburg",
      "washer repair Harrisburg",
      "dryer repair Harrisburg",
    ],
    introTitle: "Appliance repair for Harrisburg and northeast Charlotte routes",
    introText:
      "Harrisburg sits between Concord and northeast Charlotte routes. We help homeowners sort out appliance symptoms, confirm practical next steps, and schedule service when route availability allows.",
    localNotes: [
      "Helpful for Harrisburg and ZIP 28075 service requests",
      "Convenient for Concord, northeast Charlotte, and nearby Cabarrus County routes",
      "Same-day timing depends on the technician route",
    ],
    commonNeeds: [
      { title: "Refrigerator makes a tapping sound", text: "A short burst during ice production and a steady tap that follows cooling cycles are different clues. Tell us which one you noticed." },
      { title: "Top rack comes out gritty", text: "Describe the residue and how dishes in the lower rack turned out. Mention whether detergent remained in its cup." },
      { title: "Dryer leaves marks on fabric", text: "Describe the marks, their color and whether they appear along seams. Mention any scraping sound that began at the same time." },
    ],
    serviceHighlights: sharedHighlights,
    nearbyCities: ["Concord", "Charlotte", "Mint Hill", "Huntersville"],
    faqs: [
      { question: "Do I use the Concord listing for a Harrisburg address?", answer: "Use Harrisburg for 28075. If the appliance is at a separate Concord property, give us that property’s ZIP instead so we can check the right stop." },
      { question: "Can I request help for a refrigerator that still cools?", answer: "Yes. Describe the new sound, the compartment it comes from and whether the ice maker was active. Mention any change in food temperature as a separate symptom." },
      { question: "Will an opening in Concord apply to Harrisburg?", answer: "The two stops may fit the same route, but appointment times depend on the exact address. Call with 28075 and your street to check availability." },
    ],
  },
  {
    slug: "appliance-repair-monroe-nc",
    city: "Monroe",
    state: "NC",
    countyOrArea: "Union County",
    nearbyLabel: "Monroe, Indian Trail, Unionville, and Wingate",
    heroTitle: "Appliance Repair in Monroe, NC",
    heroDescription:
      "Request a repair in Monroe using the ZIP of the property, 28110 or 28112. For a rental, tell us when the tenant can provide access and who should receive the estimate.",
    metaTitle: "Appliance Repair in Monroe, NC | DAPL Appliance Repair",
    metaDescription:
      "Need appliance repair in Monroe, NC? DAPL Appliance Repair serves Monroe and nearby Union County areas with practical appliance repair guidance.",
    keywords: [
      "appliance repair Monroe NC",
      "Monroe NC appliance repair",
      "refrigerator repair Monroe NC",
      "washer repair Monroe NC",
      "dryer repair Monroe NC",
    ],
    introTitle: "Appliance repair help for Monroe and Union County",
    introText:
      "Monroe service calls are best scheduled with clear address and symptom details because route distance matters. We confirm coverage, explain likely next steps, and keep repair decisions practical.",
    localNotes: [
      "Useful for Monroe, Unionville, and ZIP 28110 service requests",
      "Good fit for kitchen, laundry, freezer, and cooling appliance problems",
      "Appointment availability depends on route timing and service address",
    ],
    commonNeeds: [
      { title: "Washer fills slowly on one setting", text: "Tell us which temperature selection was in use and whether the slowdown occurred on the first fill or during rinsing." },
      { title: "Oven loses heat after preheating", text: "Mention how far into baking the problem appeared and whether the clock or cooking mode reset." },
      { title: "Cooler display goes dark intermittently", text: "Include any alarm text you remember and whether the interior light, display and cooling stopped together." },
    ],
    serviceHighlights: sharedHighlights,
    nearbyCities: ["Indian Trail", "Matthews", "Waxhaw", "Weddington"],
    faqs: [
      { question: "Does my Monroe ZIP also cover Unionville?", answer: "Our list includes 28110 and 28112 for Monroe. We also cover Unionville under 28110. Select the installation location, especially when booking for a rental." },
      { question: "Do I need to know which washer part failed?", answer: "No. Tell us whether the washer stopped during filling, washing, rinsing or spinning. Include the last message on the panel if you have it." },
      { question: "Can I book for a tenant in Monroe?", answer: "Give us the installation address and an on-site contact. Let us know who can approve work and when the tenant can provide access so we can confirm a time." },
    ],
  },
  {
    slug: "appliance-repair-indian-land-sc",
    city: "Indian Land",
    state: "SC",
    countyOrArea: "Lancaster County",
    nearbyLabel: "Indian Land, Fort Mill, Ballantyne, and south Charlotte",
    heroTitle: "Appliance Repair in Indian Land, SC",
    heroDescription:
      "For an Indian Land repair, include the South Carolina address even if your mail says Fort Mill. We check 29707 requests for kitchen, laundry and cooling equipment before confirming the visit.",
    metaTitle: "Appliance Repair in Indian Land, SC | DAPL Appliance Repair",
    metaDescription:
      "Need appliance repair in Indian Land, SC? Send DAPL your address and appliance details to check scheduling for kitchen or laundry service.",
    keywords: [
      "appliance repair Indian Land SC",
      "Indian Land appliance repair",
      "refrigerator repair Indian Land",
      "washer repair Indian Land",
      "dryer repair Indian Land",
    ],
    introTitle: "Appliance repair for Indian Land and the south Charlotte edge",
    introText:
      "Indian Land sits close to Fort Mill, Ballantyne, and south Charlotte routes. We help homeowners handle appliance problems with clear scheduling and practical repair guidance.",
    localNotes: [
      "Helpful for Indian Land and ZIP 29707 service requests",
      "Convenient for Fort Mill, Ballantyne, and south Charlotte-area routes",
      "Route availability can vary by day and address",
    ],
    commonNeeds: [
      { title: "Two refrigerator drawers run at different temperatures", text: "Identify the drawer with the problem and whether it has its own temperature setting. Include the model if the drawers are a separate appliance." },
      { title: "Wall oven accepts some commands only", text: "Which keys still respond? Tell us if the timer works but the oven ignores Start, or if the entire panel is unresponsive." },
      { title: "Water remains below the dishwasher rack", text: "Describe how high the water sits and whether it appeared immediately after the cycle or later that evening." },
    ],
    serviceHighlights: sharedHighlights,
    nearbyCities: ["Fort Mill", "Tega Cay", "Waxhaw", "Steele Creek"],
    faqs: [
      { question: "Can I book if my 29707 address says Fort Mill?", answer: "Yes. Indian Land and Fort Mill share 29707 in our directory. Pick Indian Land for a visit here and include SC and the full street address." },
      { question: "Do you need both model numbers for a pair of cooling drawers?", answer: "If the drawers are separate units, please include both numbers and identify which one is affected. If they share a single cabinet and label, send that number." },
      { question: "Can you confirm a 29707 appointment by ZIP alone?", answer: "The ZIP identifies the general route. We need the street and any gate instructions to check travel time before confirming a visit." },
    ],
  },
  {
    slug: "appliance-repair-tega-cay-sc",
    city: "Tega Cay",
    state: "SC",
    countyOrArea: "York County",
    nearbyLabel: "Tega Cay, Fort Mill, and Rock Hill",
    heroTitle: "Appliance Repair in Tega Cay, SC",
    heroDescription:
      "Book a Tega Cay visit for a household appliance, wine cooler or ice machine. If two units share a cabinet opening, identify the one that needs work and include its own model number.",
    metaTitle: "Appliance Repair in Tega Cay, SC | DAPL Appliance Repair",
    metaDescription:
      "Need appliance repair in Tega Cay, SC? DAPL Appliance Repair helps with refrigerator, washer, dryer, dishwasher, oven, cooktop, and cooling appliance problems.",
    keywords: [
      "appliance repair Tega Cay SC",
      "Tega Cay appliance repair",
      "refrigerator repair Tega Cay",
      "washer repair Tega Cay",
      "dryer repair Tega Cay",
    ],
    introTitle: "Appliance repair help around Tega Cay",
    introText:
      "Tega Cay service calls are usually planned with Fort Mill and Rock Hill routes. Send the appliance symptoms and service address so we can confirm the best timing.",
    localNotes: [
      "Useful for Tega Cay and ZIP 29708 service requests",
      "Helpful for Fort Mill, Lake Wylie-area, and York County routes",
      "Same-day availability depends on routing and appointment load",
    ],
    commonNeeds: [
      { title: "Ice machine produces thin sheets", text: "If the bin has ice, describe its shape and whether it releases in one piece. Identify a standalone machine separately from a refrigerator ice maker." },
      { title: "Wine cooler alarm returns overnight", text: "Include which zone showed the alarm and any displayed temperatures you recorded before it cleared." },
      { title: "Washer door stays locked after the end signal", text: "Mention whether the drum stopped, the display read End and any water was still visible through the door." },
    ],
    serviceHighlights: sharedHighlights,
    nearbyCities: ["Fort Mill", "Rock Hill", "Indian Land", "Steele Creek"],
    faqs: [
      { question: "Does 29708 cover both Tega Cay and Fort Mill?", answer: "The ZIP is shared by Tega Cay and Fort Mill. Choose Tega Cay for a visit here. If a gate has a different entrance address, note it separately from the service address." },
      { question: "Can you review a separate ice machine and a wine cooler?", answer: "List the two units separately, even when they share a cabinet opening. Include the ice shape or batch issue for one and the affected temperature zone for the other." },
      { question: "Which address should I give if the entrance is on a different street?", answer: "Use the appliance location as the service address. Put the visitor entrance in the notes so the technician can plan access when the visit is confirmed." },
    ],
  },
  {
    slug: "appliance-repair-stallings-nc",
    city: "Stallings",
    state: "NC",
    countyOrArea: "Union County",
    nearbyLabel: "Stallings, Matthews, Indian Trail, and Wesley Chapel",
    heroTitle: "Appliance Repair in Stallings, NC",
    heroDescription:
      "Tell us which appliance needs service in Stallings and when someone can meet us. We check the exact 28104 address as part of our route through the Matthews and Indian Trail area.",
    metaTitle: "Appliance Repair in Stallings, NC | DAPL Appliance Repair",
    metaDescription:
      "Need appliance repair in Stallings, NC? DAPL Appliance Repair serves Stallings, Matthews, Indian Trail, and nearby Union County areas.",
    keywords: [
      "appliance repair Stallings NC",
      "Stallings appliance repair",
      "refrigerator repair Stallings",
      "washer repair Stallings",
      "dryer repair Stallings",
    ],
    introTitle: "Appliance repair for Stallings and nearby southeast suburbs",
    introText:
      "Stallings is often part of the same southeast route as Matthews and Indian Trail. We help homeowners get clear answers on appliance symptoms and practical repair options.",
    localNotes: [
      "Useful for Stallings, Matthews, and ZIP 28104 service requests",
      "Good fit for homes near Indian Trail, Wesley Chapel, and southeast Charlotte",
      "Scheduling depends on route availability and the service address",
    ],
    commonNeeds: [
      { title: "Dryer counts down without turning", text: "Tell us if the timer advanced, whether the drum ever moved and what happened just before the cycle stopped." },
      { title: "Refrigerator drips after dispensing", text: "Describe whether the drip ends after a few seconds or collects in the tray between uses. Note any change in water flow." },
      { title: "One cooktop zone ignores adjustments", text: "Identify the zone by position and describe the last displayed setting. Mention if a paired or bridge mode was active." },
    ],
    serviceHighlights: sharedHighlights,
    nearbyCities: ["Matthews", "Indian Trail", "Weddington", "Waxhaw"],
    faqs: [
      { question: "Which location should I choose for a 28104 service call?", answer: "Our coverage list includes Stallings, Matthews, Weddington and Wesley Chapel for 28104. Choose the community where the unit sits and give us the street address to confirm the stop." },
      { question: "How do I describe an intermittent dryer issue?", answer: "Include the program that was running and whether the timer, heat or tumbling stopped first. An approximate point in the cycle is enough." },
      { question: "Can I request an afternoon visit in Stallings?", answer: "Yes. Include your earliest access time and a callback number. We’ll check the route through the Matthews and Indian Trail area before confirming." },
    ],
  },
  {
    slug: "appliance-repair-steele-creek-charlotte-nc",
    city: "Steele Creek",
    state: "NC",
    countyOrArea: "southwest Charlotte",
    nearbyLabel: "Steele Creek, southwest Charlotte, Pineville, and Lake Wylie",
    heroTitle: "Appliance Repair in Steele Creek, Charlotte, NC",
    heroDescription:
      "We review 28273 and 28278 addresses in southwest Charlotte. For an apartment laundry repair, tell us whether your washer and dryer are stacked and include the building and unit number.",
    metaTitle: "Appliance Repair in Steele Creek, Charlotte | DAPL",
    metaDescription:
      "Need appliance repair in Steele Creek or southwest Charlotte? DAPL Appliance Repair helps with kitchen, laundry, and cooling appliance issues near ZIP 28278.",
    keywords: [
      "appliance repair Steele Creek Charlotte NC",
      "Steele Creek appliance repair",
      "appliance repair 28278",
      "refrigerator repair Steele Creek",
      "dryer repair Steele Creek",
    ],
    introTitle: "Appliance repair for Steele Creek and southwest Charlotte",
    introText:
      "Steele Creek and southwest Charlotte service calls often connect with Pineville, Fort Mill, and Lake Wylie-area routes. We confirm coverage by address and keep repair recommendations straightforward.",
    localNotes: [
      "Useful for Steele Creek, southwest Charlotte, and ZIP 28278 service requests",
      "Helpful for homes near Pineville, Lake Wylie, and the south Charlotte corridor",
      "Appointment availability depends on route timing and service address",
    ],
    commonNeeds: [
      { title: "Stacked laundry unit stops mid-cycle", text: "Specify the upper or lower machine and whether the pair shares a single control panel. A model for each separate appliance helps us plan access." },
      { title: "Freezer hums and the temperature rises", text: "Tell us if it is a separate freezer or part of a refrigerator. Include any temperature history already shown on the display." },
      { title: "Dishwasher door drops when opened", text: "Describe whether the door started falling suddenly or became heavier gradually. Mention a custom front panel or recent cabinetry work." },
    ],
    serviceHighlights: sharedHighlights,
    nearbyCities: ["Charlotte", "Fort Mill", "Tega Cay", "Indian Land"],
    faqs: [
      { question: "Should I enter Charlotte or Steele Creek for a southwest Charlotte visit?", answer: "Both 28273 and 28278 appear under Steele Creek and Charlotte. Use Steele Creek for a property here and include the building and unit number for apartment access." },
      { question: "Do you need to know if my washer and dryer are stacked?", answer: "Yes. Mention if the units share controls or have separate model labels and how much access there is inside the laundry closet." },
      { question: "Can I schedule service in an apartment building?", answer: "Include the property name, building, apartment and any visitor parking rules. If management controls access, tell us when someone can meet the technician." },
    ],
  },
  {
    slug: "appliance-repair-rock-hill-sc",
    city: "Rock Hill",
    state: "SC",
    countyOrArea: "York County",
    nearbyLabel: "Rock Hill, Fort Mill, and York County",
    heroTitle: "Appliance Repair in Rock Hill, SC",
    heroDescription:
      "For Rock Hill appliance service, check 29730 or 29732. We also review select commercial refrigeration requests by model, equipment type and business access hours.",
    metaTitle: "Appliance Repair in Rock Hill, SC | DAPL Appliance Repair",
    metaDescription:
      "Book appliance repair in Rock Hill, SC for cooling, heating or drainage problems. Call DAPL with your address to check the next available route.",
    keywords: [
      "appliance repair Rock Hill SC",
      "Rock Hill appliance repair",
      "refrigerator repair Rock Hill",
      "washer repair Rock Hill SC",
      "dryer repair Rock Hill SC",
    ],
    introTitle: "Appliance repair help for Rock Hill and York County",
    introText:
      "Rock Hill calls require clear scheduling because they sit farther from central Charlotte routes. Share your appliance symptoms and address, and we will confirm whether we can fit the visit into the route.",
    localNotes: [
      "Useful for Rock Hill and nearby York County addresses when route availability allows",
      "Good fit for kitchen, laundry, freezer, and cooling appliance issues",
      "Coverage and same-day timing depend on schedule and service address",
    ],
    commonNeeds: [
      {
        title: "Refrigerators warming up or leaking",
        text:
          "For Rock Hill routes, we ask whether the issue is cooling, water, frost, or ice maker related so the appointment is worth the trip.",
      },
      {
        title: "Washers not draining or spinning",
        text:
          "If the washer leaves water behind or will not spin, tell us about sounds, error codes, and where the cycle stops.",
      },
      {
        title: "Dryers running without enough heat",
        text:
          "A dryer can run normally but still fail to dry. We ask whether there is heat, airflow, or a burning smell before confirming next steps.",
      },
      {
        title: "Dishwashers failing to drain or clean",
        text:
          "Drain and cleaning issues can involve water level, spray arms, filters, pumps, or installation details that need a focused look.",
      },
      {
        title: "Ovens and cooktops with heating trouble",
        text:
          "Heating trouble can show up as slow preheat, uneven cooking, failed ignition, or dead burners. We ask which symptom is most obvious.",
      },
      {
        title: "Freezers and ice machines with cooling issues",
        text:
          "Cooling equipment problems can affect stored food quickly, so we collect temperature, frost, water, and noise details before scheduling.",
      },
    ],
    serviceHighlights: sharedHighlights,
    nearbyCities: ["Fort Mill", "Tega Cay", "Indian Land", "Steele Creek"],
    faqs: [
      { question: "How do I check a Rock Hill address for a business?", answer: "Our Rock Hill list includes 29730 and 29732. Include the business name, suite, access hours and equipment model so we can confirm the address and whether the unit is eligible." },
      {
        question: "Is same-day appliance repair available in Rock Hill?",
        answer:
          "Same-day service may be available depending on the day and route. Calling directly is the fastest way to check.",
      },
      {
        question: "What appliances can you help with in Rock Hill?",
        answer:
          "We help with many common refrigerator, washer, dryer, dishwasher, oven, cooktop, freezer, ice machine, wine cooler, and select commercial refrigeration issues.",
      },
    ],
  },
  ...(Object.keys(profiles) as (keyof typeof profiles)[]).map(regionalPage),
];

export const serviceAreaPagesDirectory = serviceAreaPages.map((area) => ({
  slug: area.slug,
  city: area.city,
  state: area.state,
  label: `${area.city}, ${area.state}`,
}));

export function getServiceAreaPage(slug: string) {
  return serviceAreaPages.find((area) => area.slug === slug);
}
