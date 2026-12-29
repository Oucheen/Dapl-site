// The three primary symptoms also appear on the appliance illustration.
type Question = [issue: string, prompt: string, first: string, second: string, third: string, checks: string];
export const questions: Record<string, Question[]> = {
  "Refrigerator": [
    ["No ice", "What happens at the ice maker?", "No ice at all", "Very little ice", "Ice won’t dispense", "Water supply, ice bin and dispenser"],
    ["Not cooling", "Which section is warm?", "Fridge only", "Fridge and freezer", "Cooling comes and goes", "Airflow, fan operation and temperature readings"],
    ["Leaking water", "Where do you see water?", "Inside the fridge", "Under the appliance", "At the dispenser", "Drain, water lines and door seals"],
    ["Water dispenser", "What happens when you press the dispenser?", "No water", "Slow flow", "It drips", "Dispenser switch, filter and water supply"],
    ["Freezer warm", "What changed in the freezer?", "Food is soft", "Frost buildup", "Temperature varies", "Freezer temperature, fan and seals"],
    ["Door won’t seal", "Which door is affected?", "Fresh food door", "Freezer door", "Both", "Gaskets, hinges and alignment"],
    ["Unusual noise", "When do you hear it?", "All the time", "When cooling", "When the door opens", "Fans and compressor operation"],
    ["Frost buildup", "Where is the frost?", "Back wall", "Near a door", "Inside the freezer", "Door seal and defrost system"],
  ],
  "Washer": [
    ["Won’t start", "What happens when you press Start?", "No lights", "Lights, no cycle", "Door won’t lock", "Power, door lock and controls"],
    ["Won’t spin", "What happens near the end of a cycle?", "Water stays inside", "Drum won’t turn", "Clothes are soaked", "Drain pump, drum drive and load balance"],
    ["Leaking water", "When does the leak appear?", "While filling", "During washing", "While draining", "Hoses, seals and drain connections"],
    ["Not draining", "What happens during draining?", "Pump hums", "Drains slowly", "No pump sound", "Drain hose, filter and pump"],
    ["Shaking", "When does it shake?", "During filling", "During spin", "Throughout the cycle", "Suspension, balance and leveling"],
    ["Door locked", "When did it lock?", "After a cycle", "During a cycle", "Before starting", "Door latch and controls"],
    ["Won’t fill", "What happens at the start?", "No water", "Fills slowly", "Only one temperature", "Inlet valves and water flow"],
    ["Stops mid-cycle", "When does it stop?", "During wash", "During rinse", "During spin", "Control signals and drainage"],
  ],
  "Dishwasher": [
    ["Won’t start", "What do you notice at startup?", "No lights", "Lights flash", "Door won’t latch", "Door latch, controls and power"],
    ["Not cleaning", "What’s left on the dishes?", "Food residue", "Cloudy film", "Soap residue", "Filters, spray arms and water circulation"],
    ["Not draining", "What happens at the end of the cycle?", "Water at the bottom", "Pump keeps running", "Cycle stops early", "Drain filter, pump and drain hose"],
    ["Leaking water", "Where do you see water?", "Under the door", "Under the unit", "Near the sink", "Hoses, seals and drain connections"],
    ["Dishes stay wet", "Which items are wet?", "Everything", "Mostly plastic", "Only the top rack", "Drying system and cycle settings"],
    ["No water", "What do you hear?", "Nothing", "A hum", "Draining only", "Water supply and inlet valve"],
    ["Door won’t latch", "How does the door behave?", "Bounces open", "Won’t line up", "No click", "Latch and hinges"],
    ["Unusual noise", "When is it noisy?", "Filling", "Washing", "Draining", "Spray arms, motor and pump"],
  ],
  "Dryer": [
    ["No heat", "How do clothes feel after a cycle?", "Completely cold", "Slightly warm", "Heat comes and goes", "Heating system, sensors and airflow"],
    ["Drum stopped", "What do you hear after pressing Start?", "Nothing", "Motor humming", "A click, then silence", "Door switch, drive belt and motor"],
    ["Takes too long", "How long does a load take?", "Two cycles", "Three or more cycles", "Stops while damp", "Airflow, moisture sensors and heating system"],
    ["Won’t start", "What happens when you press Start?", "No lights", "It clicks", "Lights flash", "Door switch, power and controls"],
    ["Unusual noise", "What does it sound like?", "Squealing", "Rumbling", "Rattling", "Rollers, belt and drum"],
    ["Stops early", "When does it stop?", "Right away", "After a few minutes", "Near the end", "Moisture sensors and timer"],
    ["Door won’t close", "What happens at the door?", "Latch won’t catch", "Door sits unevenly", "Door pops open", "Hinge, latch and door switch"],
    ["Display is blank", "When did it go blank?", "Before starting", "During a cycle", "After a cycle", "Power and display controls"],
  ],
  "Oven": [
    ["Controls", "How are the controls behaving?", "Display is blank", "Buttons don’t respond", "Error on display", "Control panel, power and display connections"],
    ["Uneven temperature", "Where is the temperature uneven?", "One side only", "Top versus bottom", "Varies between cycles", "Temperature sensor, heating elements and fan"],
    ["Door issue", "What’s happening with the door?", "Won’t open", "Won’t close", "Latch is stuck", "Hinges, latch and locking mechanism"],
    ["No heat", "Which mode is affected?", "Bake", "Broil", "Both", "Heating system and controls"],
    ["Slow preheating", "How often does this happen?", "Every time", "Occasionally", "First use of the day", "Temperature sensor and heating system"],
    ["Fan noise", "When do you hear it?", "Preheating", "During cooking", "After cooking", "Cooling and convection fans"],
    ["Door won’t seal", "What do you notice?", "Visible gap", "Loose gasket", "Door looks uneven", "Hinges and gasket"],
    ["Light stays off", "When is the light off?", "Door open", "During cooking", "Always", "Light assembly and switch"],
  ],
  "Freezer": [
    ["Not freezing", "What happens to frozen food?", "Softens", "Thaws completely", "Varies over time", "Temperature, airflow and seals"],
    ["Frost buildup", "Where is the frost?", "Near the door", "Back wall", "Throughout", "Door seal and defrost system"],
    ["Leaking water", "Where is the water?", "Inside", "At the front", "Underneath", "Drainage and seals"],
    ["Unusual noise", "What do you hear?", "Rattle", "Clicking", "Loud hum", "Moving components and mountings"],
    ["Door won’t seal", "What happens when closing?", "Visible gap", "Door pops open", "Loose gasket", "Gasket and door alignment"],
    ["Runs constantly", "When did you notice this?", "Today", "This week", "Longer ago", "Temperature readings and controls"],
    ["Alarm sounds", "When does the alarm sound?", "After opening", "Door closed", "After a power outage", "Temperature sensor, door switch and seals"],
    ["Light out", "What happens to the light?", "Stays off", "Flickers", "Works sometimes", "Switch, lamp and controls"],
  ],
  "Wine Cooler": [
    ["Not cooling", "How often is it warm?", "Always", "Sometimes", "After loading", "Airflow and temperature readings"],
    ["Temperature issue", "What happens to the temperature?", "Too warm", "Too cold", "It fluctuates", "Sensor and controls"],
    ["Unusual noise", "What do you hear?", "Rattle", "Clicking", "Loud hum", "Moving components and mountings"],
    ["Condensation", "Where is moisture collecting?", "Inside the cabinet", "On the glass", "Around the seal", "Door seals, drainage and temperature"],
    ["Door won’t close", "What prevents closing?", "Door rubs", "Seal pulls away", "Door springs open", "Gasket and hinge alignment"],
    ["Light out", "What happens to the light?", "Stays off", "Flickers", "Works sometimes", "Switch, lamp and controls"],
    ["Controls", "What is happening?", "Blank display", "Buttons unresponsive", "Intermittent response", "Display and controls"],
    ["Runs constantly", "When did you notice this?", "Today", "This week", "Longer ago", "Temperature readings and controls"],
  ],
  "Ice Machine": [
    ["No ice", "When did ice production stop?", "Today", "This week", "Longer ago", "Water supply, cooling and controls"],
    ["Low output", "How much ice is it producing?", "Almost none", "Half as much", "Varies by day", "Water flow and cycle timing"],
    ["Leaking water", "Where is the water?", "Inside", "At the front", "Underneath", "Drainage and seals"],
    ["Unusual noise", "What do you hear?", "Rattle", "Clicking", "Loud hum", "Moving components and mountings"],
    ["Small cubes", "What do the cubes look like?", "Hollow", "Thin", "Mixed sizes", "Water flow and freeze cycle"],
    ["Won’t start", "What happens at startup?", "Blank display", "Lights only", "Brief hum", "Power supply, bin sensor and controls"],
    ["Ice melting", "Where is water collecting?", "Inside the bin", "Around the unit", "Near the drain", "Drain, bin insulation and ice production"],
    ["Stops early", "When does it stop?", "During filling", "During freezing", "During harvest", "Water supply, sensors and harvest cycle"],
  ],
  "Cooktop": [
    ["Burner not working", "How many burners are affected?", "One", "Several", "All", "Burner, connections and controls"],
    ["Ignition issue", "What happens at ignition?", "No click", "Repeated clicks", "Starts intermittently", "Ignition system and burner assembly"],
    ["Temperature issue", "What happens to the temperature?", "Too warm", "Too cold", "It fluctuates", "Sensor and controls"],
    ["Controls", "What is happening?", "Blank display", "Buttons unresponsive", "Intermittent response", "Display and controls"],
    ["Uneven heating", "Which zones heat unevenly?", "One zone", "Several zones", "All zones", "Burners and power controls"],
    ["Indicator light", "What does the light do?", "Stays on", "Never lights", "Flashes", "Indicator circuit and sensor"],
    ["Switch issue", "What happens at the switch?", "Sticks", "Turns freely", "No response", "Knob, switch and wiring"],
    ["Stops early", "When does heating stop?", "Immediately", "After warming up", "At high settings", "Controls and temperature limiter"],
  ],
};

export const special = ["Error code", "Other issue", "Not sure"];
export function forAppliance(name: string, type: string) {
  const rows = questions[type].slice();
  if (type === "Washer" && ["Whirlpool", "Maytag", "Crosley", "Roper", "Admiral", "Estate", "Speed Queen", "Amana", "Hotpoint"].includes(name)) {
    rows[5] = ["Lid won’t unlock", "When did the lid get stuck?", "After a wash", "During a cycle", "Before starting", "Lid lock and controls"];
    rows[0] = ["Won’t start", "What happens at startup?", "No lights", "Lights, no cycle", "Lid won’t lock", "Power, lid switch and controls"];
  }
  if (type === "Refrigerator" && !["Samsung", "LG", "Whirlpool", "GE", "Frigidaire"].includes(name)) {
    rows[0] = ["Unusual noise", "What do you hear?", "Rattle", "Clicking", "Loud hum", "Fans and motor operation"];
    rows[1] = ["Not cooling", "How often is it warm?", "Always", "After loading", "Intermittently", "Airflow and temperature readings"];
    rows[2] = ["Leaking water", "Where is the water?", "Inside", "At the front", "Underneath", "Drain and seals"];
    rows[3] = questions["Wine Cooler"][3];
    rows[4] = questions.Freezer[5];
    rows[5] = questions.Freezer[4];
    rows[6] = questions.Freezer[7];
    rows[7] = questions.Freezer[1];
  }
  return rows;
}
