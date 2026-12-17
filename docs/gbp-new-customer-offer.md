# GBP New Customer Offer - NEW15

Public destination after deployment: https://www.daplappliance.com/new-customer-offer

## GBP Fields

Title: New Customers: $15 Off Your First Repair

Description:

```text
New to DAPL Appliance Repair? Save $15 on your first completed residential appliance repair. We help with refrigerator, washer, dryer, dishwasher, oven, and cooktop problems. Use code NEW15 when requesting service. Contact us to confirm coverage and appointment availability.
```

Coupon code: NEW15

Link to redeem offer:

https://www.daplappliance.com/new-customer-offer?utm_source=google&utm_medium=organic&utm_campaign=gbp_new15

Terms:

```text
For first-time residential customers only. $15 off one completed appliance repair. Not valid for diagnostic-only visits. One discount per household. Cannot be combined with other offers. Request NEW15 when scheduling. Eligibility and appointment availability are confirmed by service address.
```

Set the actual offer start/end dates in GBP; no expiry date has been invented on the destination page.

## Request Handling

- The existing website contact form sends promoCode=NEW15 and leadSource=new-customer-offer.
- The contact API already passes these fields to lead storage and notifications. The existing generate_lead event includes the promo code and source.
- NEW15 is recognized as a $15 promo when a draft invoice is created from a lead. Customer eligibility and completed-repair requirements still require dispatcher review; this does not create an HCP discount or approve eligibility.
- Homepage savings are $15, with NEW15 for first-time customers. New military and retirement invoice adjustments are $15; existing stored invoice line amounts are not migrated. Previously issued WEB30/WEB25 codes retain their historical values.
- Main page CTA uses the website form so the code is carried with the request. Customers using the global HCP widget should mention NEW15 themselves.
- Returning-customer page and RETURN15 remain separate.
