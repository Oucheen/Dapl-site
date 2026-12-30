import type { CallService } from "./housecall-voice";

export const emptyService: CallService = { name: "", description: "", quantity: "1", price: "", taxable: false };
export const serviceCall: CallService = {
  ...emptyService,
  name: "Service Call & Diagnostic Fee",
  description: "Our service call includes an on-site appliance diagnosis and a repair estimate. If you decide to proceed with the repair, the diagnostic fee will be applied toward the repair cost.",
  price: "78.00",
};
export const favoriteServices: CallService[] = [
  {
    ...serviceCall,
    name: "Commercial Appliance Service Call & Diagnostic Fee",
    description: "Our service call includes an on-site diagnosis of commercial equipment and a repair estimate. If you decide to proceed with the repair, the diagnostic fee will be applied toward the repair cost.",
    price: "100.00",
  },
  serviceCall,
];
