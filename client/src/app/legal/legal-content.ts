export interface LegalSection {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
}

export interface LegalPage {
  title: string;
  description: string;
  intro: string;
  updatedAt: string;
  notice?: string;
  sections: LegalSection[];
  related?: { label: string; path: string }[];
}

export const LEGAL_PAGES: Record<string, LegalPage> = {
  'data-deletion': {
    title: 'Data Deletion & Privacy Requests',
    description: 'Request access to, correction of, or deletion of information associated with a KABHI account or privacy request.',
    intro: 'Use this public form to request access, correction, deletion, or another privacy action. KABHI may verify the request before acting.',
    updatedAt: '26 December 2026',
    sections: [
      {
        heading: '1. What this request can cover',
        paragraphs: [
          'You can request access to information associated with your KABHI account, correction of inaccurate information, deletion of information where applicable, or another privacy question.',
          'A deletion request does not automatically remove an account or every record. KABHI may need to retain certain order, audit, security, fraud-prevention, or legally required records.'
        ]
      },
      {
        heading: '2. Information to provide',
        paragraphs: [
          'Provide your name, email address, account phone number, and a clear description of the information or action requested. A contact phone is optional if a different number is safer for follow-up.',
          'Do not submit passwords, payment-card numbers, OTP codes, or other secrets in this form.'
        ]
      },
      {
        heading: '3. Identity verification',
        paragraphs: [
          'KABHI may ask for additional information to verify that the requester controls the account or phone number. The application cannot guarantee that a request will be completed without verification.',
          'If a request is submitted for someone else, explain your authority and provide the information needed for review.'
        ]
      },
      {
        heading: '4. What happens after submission',
        paragraphs: [
          'The form creates a privacy request record and returns a request reference. KABHI may contact the provided email or phone for clarification.',
          'The request is reviewed under the current Privacy Policy and applicable law. Processing time and outcome can vary by the records involved.'
        ]
      },
      {
        heading: '5. Records that may remain',
        paragraphs: [
          'Some order, billing, audit, security, fraud-prevention, and support records may need to remain for legitimate operational or legal reasons. Where a record cannot be deleted, KABHI may restrict or anonymize it when appropriate.',
          'Restaurant, payment, or delivery records may be controlled by the restaurant or other provider involved in fulfilment.'
        ]
      },
      {
        heading: '6. Other privacy requests',
        paragraphs: [
          'For a question that is not covered by the form, use the public contact route. For a restaurant partner application, keep the registration ID available.',
          'For an order-specific concern, contact support with the order reference and phone number, but do not send passwords or payment details.'
        ]
      }
    ],
    related: [
      { label: 'Privacy Policy', path: '/privacy-policy' },
      { label: 'Cookie Policy', path: '/cookie-policy' },
      { label: 'Contact KABHI', path: '/contact' }
    ]
  },
  'privacy-policy': {
    title: 'Privacy Policy',
    description: 'How KABHI collects, uses, shares, retains, and protects information in the KABHI website and ordering application.',
    intro: 'This policy explains the information handling described by the current KABHI application. It is intended to be transparent about the actual customer, restaurant, authentication, ordering, analytics, and communication features.',
    updatedAt: '26 December 2026',
    sections: [
      {
        heading: '1. Introduction',
        paragraphs: [
          'This Privacy Policy applies to the KABHI website, public marketplace, customer ordering application, restaurant partner portal, and related support features. “KABHI,” “we,” and “our” refer to the platform operating under the KABHI brand.',
          'This policy describes the application’s current behavior. It does not promise that every optional provider or integration is active in every deployment.'
        ]
      },
      {
        heading: '2. Identity of the platform operator',
        paragraphs: [
          'The public application identifies the platform as KABHI. A legal entity name, commercial registration number, and license details are not published by the application, so this page does not invent or imply them.',
          'The official public contact route is /contact. For a privacy or data request, use the data-deletion request form or the contact route and provide enough information for KABHI to understand your request.'
        ]
      },
      {
        heading: '3. Scope of this policy',
        paragraphs: [
          'This policy covers information handled by the KABHI website and ordering application, including public marketplace inquiries, customer accounts, delivery addresses, orders, partner registrations, restaurant portal information, analytics, and communications.',
          'A restaurant is an independent business responsible for preparing and delivering its own orders. Information that a restaurant needs to fulfil an order is shared with that restaurant.'
        ]
      },
      {
        heading: '4. Information customers provide',
        paragraphs: [
          'Customers may provide a name, phone number, delivery address, location coordinates, order items, special instructions, preferred language, feedback, and contact information for support or privacy requests.',
          'Customers should not submit passwords, payment-card details, or other sensitive information through the public support chatbot or contact form.'
        ]
      },
      {
        heading: '5. Restaurant partner information',
        paragraphs: [
          'Restaurant registration can include business and representative details, contact information, address and map coordinates, operating information, delivery coverage, menu details, and declarations required for application review.',
          'Application details are used for KABHI Admin review and partner administration. Only restaurant information that is approved and configured for customer-facing use is made available in the marketplace.'
        ]
      },
      {
        heading: '6. Authentication information',
        paragraphs: [
          'Customer authentication uses Firebase Phone Authentication. KABHI verifies a Firebase ID token and uses the verified phone number to create or sign in to the customer account. KABHI does not store a customer password.',
          'Restaurant and Admin accounts use email and bcrypt password hashes. Authentication records can include login status, password-change timestamps, role, restaurant assignment, and security audit details.'
        ]
      },
      {
        heading: '7. Delivery location and address information',
        paragraphs: [
          'A customer can save address labels, building or room details, street, zone, area, and optional latitude/longitude coordinates. The application uses address and coordinate information to validate restaurant service coverage and prepare an order.',
          'Google Maps is loaded only when a Google Maps API key is configured. The application also supports map-coordinate entry in the ordering experience. The application does not currently include an OpenStreetMap integration.'
        ]
      },
      {
        heading: '8. Order information',
        paragraphs: [
          'Order records can include the customer or guest identity, restaurant, selected menu items, quantities, instructions, address, coordinates, prices, discounts, delivery fee, total, currency, payment method, status, cancellation or rejection reason, and terms acknowledgement.',
          'The restaurant receives the information needed to prepare and fulfil the order. KABHI does not dispatch delivery riders; restaurants arrange their own fulfilment.'
        ]
      },
      {
        heading: '9. Payment-related information',
        paragraphs: [
          'The current ordering application supports cash-to-restaurant and POS-machine payment methods. It does not include a card-payment gateway or store card details.',
          'KABHI records payment status and order totals where applicable. A restaurant may handle payment at the time of fulfilment according to the method selected.'
        ]
      },
      {
        heading: '10. Website analytics',
        paragraphs: [
          'The application sends privacy-conscious product events to KABHI’s analytics pipeline. The event pipeline uses a session identifier and records event type, page, device/browser/OS category, and a limited metadata allowlist.',
          'The application does not collect IP addresses, precise locations, names, contact details, payment data, raw chatbot prompts, or message content through this event pipeline. Analytics event records are configured to expire after 180 days.',
          'Google Analytics or Google Tag Manager and Microsoft Clarity can be loaded when their identifiers are configured. Those providers may process information under their own terms and controls.'
        ]
      },
      {
        heading: '11. Cookies and similar technologies',
        paragraphs: [
          'The KABHI application uses browser sessionStorage for an analytics session identifier. When configured, third-party analytics scripts may use cookies or similar technologies.',
          'The application honours the browser’s Do Not Track setting by disabling its analytics initialization. Browser settings and provider controls can also restrict or delete locally stored identifiers.',
          'The public application does not currently present a general cookie-consent banner. See the Cookie Policy for the current browser-storage and third-party-script description.'
        ]
      },
      {
        heading: '12. AI-powered food search',
        paragraphs: [
          'Natural-language food searches may be sent to KABHI’s AI service when an OpenAI API key is configured. Search processing uses the submitted query and relevant structured context to interpret food intent.',
          'The application can operate with rule-based search when AI processing is unavailable. AI search should not be treated as a guarantee of restaurant availability, price, ingredients, or delivery.'
        ]
      },
      {
        heading: '13. Third-party integrations',
        paragraphs: [
          'The application includes integrations for Google Firebase, Meta WhatsApp Cloud API, optional Twilio WhatsApp compatibility, Google Analytics/Tag Manager, Microsoft Clarity, OpenAI, Google Cloud Translation, Google Maps, and SMTP email.',
          'An integration processes information only when it is configured and the relevant feature is used. The public policy does not assume that every optional integration is active in the deployed environment.'
        ]
      },
      {
        heading: '14. WhatsApp communications',
        paragraphs: [
          'When WhatsApp sending is enabled, the application can use Meta WhatsApp templates for customer OTP verification and order-related notifications. Customer WhatsApp order updates can be controlled through account notification preferences.',
          'WhatsApp templates and provider configuration are deployment-dependent. This policy does not claim that all customers receive every message or that WhatsApp is enabled in every environment.'
        ]
      },
      {
        heading: '15. SMS authentication',
        paragraphs: [
          'Customer phone authentication is provided through Firebase Phone Authentication. Firebase sends the SMS verification code and verifies the phone number; KABHI receives the verified identity token and phone claim.',
          'A WhatsApp OTP flow is available as an optional alternative when configured. It is not the primary customer authentication method described by the application.'
        ]
      },
      {
        heading: '16. Information sharing',
        paragraphs: [
          'KABHI shares appropriate customer and order information with the restaurant selected by the customer so the restaurant can prepare and deliver the order.',
          'Information may also be shared with configured service providers that support authentication, analytics, AI processing, translation, maps, email, and WhatsApp. KABHI does not claim that every provider is active at all times.',
          'KABHI may disclose information when required by law or to protect the security and integrity of the platform.'
        ]
      },
      {
        heading: '17. Data storage and security',
        paragraphs: [
          'KABHI uses MongoDB for application records. Restaurant and Admin passwords are stored as bcrypt hashes. Authentication challenges use hashed OTP values and short-lived records.',
          'No public policy can guarantee absolute security. KABHI uses access controls, authentication, audit logging, and configured security settings, but security depends on the deployment and the behavior of third-party services.'
        ]
      },
      {
        heading: '18. Data retention',
        paragraphs: [
          'Retention varies by record type and configuration. Analytics events expire after 180 days, phone-auth challenges expire after 24 hours, and AI conversations are configured with a 30-day TTL. Audit, history, and security records have separate configured retention periods.',
          'Orders, accounts, partner applications, support requests, and other records may remain for as long as needed for the service, operational records, security, fraud prevention, audit, or legal requirements.'
        ]
      },
      {
        heading: '19. User privacy rights',
        paragraphs: [
          'Subject to applicable law and verification requirements, customers may request access to, correction of, or deletion of information associated with their account or privacy request.',
          'KABHI may need to verify identity and the account or phone number before acting. A request may be limited if records are needed to fulfil an order, prevent fraud, maintain security, or meet legal obligations.'
        ]
      },
      {
        heading: '20. Account deletion requests',
        paragraphs: [
          'Use the data-deletion request page to submit an access, correction, deletion, or other privacy request. The form creates a request record; it does not automatically delete an account.',
          'KABHI may ask for additional information to verify the request. Some order, audit, billing, or security records may need to remain where required for legitimate operational or legal reasons.'
        ]
      },
      {
        heading: '21. Policy updates',
        paragraphs: [
          'This policy may be updated when the application, integrations, or data practices change. The updated date shown on this page identifies the current public version.',
          'For customer terms that are required during checkout, the application stores the accepted terms version and acceptance time.'
        ]
      },
      {
        heading: '22. Contact information',
        paragraphs: [
          'Use the public contact route for privacy questions or support. For an access, correction, or deletion request, submit the data-deletion form with the relevant account phone number and request details.',
          'Do not include passwords, payment-card numbers, or other sensitive secrets in a privacy request.'
        ]
      }
    ],
    related: [
      { label: 'Cookie Policy', path: '/cookie-policy' },
      { label: 'Data deletion request', path: '/data-deletion' },
      { label: 'WhatsApp Policy', path: '/whatsapp-policy' },
      { label: 'Contact KABHI', path: '/contact' }
    ]
  },
  'terms-and-conditions': {
    title: 'Terms and Conditions',
    description: 'Customer-facing terms for using the KABHI marketplace and ordering application.',
    intro: 'These terms describe the current marketplace model and the responsibilities of customers, restaurants, and KABHI. They are a public description, not a substitute for advice from a qualified legal adviser.',
    updatedAt: '26 December 2026',
    notice: 'Legally significant clauses should be reviewed by a qualified legal adviser before relying on this page as a final contractual document.',
    sections: [
      { heading: '1. Acceptance of terms', paragraphs: ['By using KABHI’s customer ordering application, you agree to these terms and the policies linked from this page. The app may require a separate current customer terms acknowledgement before checkout.'] },
      { heading: '2. Customer eligibility', paragraphs: ['Customers must be able to enter a valid phone number and use the ordering application lawfully. The application is designed for Qatar-focused food ordering.'] },
      { heading: '3. Customer accounts', paragraphs: ['Customer accounts are created after Firebase phone verification. The application does not store a customer password. Account details, notification preferences, addresses, and order history are linked to the authenticated customer where applicable.'] },
      { heading: '4. Phone number verification', paragraphs: ['A customer must verify a phone number through Firebase Phone Authentication to place an order. An optional WhatsApp OTP flow may be available when configured.'] },
      { heading: '5. Accurate customer information', paragraphs: ['You are responsible for providing accurate contact, address, location, and order information. Incorrect or incomplete details can prevent the restaurant from preparing or delivering an order.'] },
      { heading: '6. Restaurant listings', paragraphs: ['Restaurant profiles, menus, ingredients, prices, images, hours, and service coverage are supplied or managed by participating restaurants and may change. A listing is not a guarantee that an item is available.'] },
      { heading: '7. Menu information', paragraphs: ['Restaurants are responsible for their menu descriptions and availability. Customers with allergies or strict dietary requirements should confirm ingredients and preparation directly with the restaurant.'] },
      { heading: '8. Food availability', paragraphs: ['Availability can change because of stock, preparation capacity, operating status, or other restaurant decisions. A restaurant may reject or cancel an order where the app permits it.'] },
      { heading: '9. Pricing in QAR', paragraphs: ['Order prices and totals are calculated by the server in QAR. The app ignores client-submitted totals and applies current menu prices, promotions, delivery fees, and other applicable fields before confirmation.'] },
      { heading: '10. Restaurant promotions', paragraphs: ['Promotions are subject to the active offer details and checkout validation. Eligibility, minimum order, discount, and expiry are not guaranteed beyond the current restaurant and app information.'] },
      { heading: '11. Order placement', paragraphs: ['Placing an order sends the selected items and customer details to the relevant restaurant. An order is not a promise of acceptance, preparation, or delivery.'] },
      { heading: '12. Order confirmation', paragraphs: ['The app presents a server-calculated order and the restaurant’s acceptance status. A restaurant can accept or reject a pending order according to the app’s state rules.'] },
      { heading: '13. Restaurant acceptance or rejection', paragraphs: ['Restaurants control acceptance and operational order status. KABHI may automatically reject a pending order after the configured SLA timeout.'] },
      { heading: '14. Preparation responsibilities', paragraphs: ['Restaurants prepare food and remain responsible for food quality, ingredients, allergens, packaging, and preparation. KABHI does not operate restaurant kitchens.'] },
      { heading: '15. Delivery responsibilities', paragraphs: ['Restaurants arrange their own delivery. KABHI does not dispatch delivery riders or operate a courier fleet. Delivery fees, coverage, timing, and fulfilment vary by restaurant.'] },
      { heading: '16. Payment methods', paragraphs: ['The current app supports cash-to-restaurant and POS-machine payment methods. KABHI does not currently process card payments or store card details. Review the payment method shown at checkout.'] },
      { heading: '17. Cancellation requests', paragraphs: ['A customer can request cancellation only while the configured cancellation window and order status allow it. The current default is five minutes from order creation, but deployment configuration may change the window.'] },
      { heading: '18. Refund handling', paragraphs: ['Refund or adjustment handling depends on the payment method, restaurant decision, and the order’s status. The app does not promise an automatic refund. Use the support route for an order-specific request.'] },
      { heading: '19. Customer support', paragraphs: ['Use the public contact route or the relevant order support action. KABHI cannot access every restaurant’s operational details and may need to refer a request to the restaurant handling the order.'] },
      { heading: '20. User responsibilities', paragraphs: ['You must use KABHI lawfully, keep account access secure, provide accurate information, and avoid interfering with the service or another person’s account.'] },
      { heading: '21. Prohibited activities', paragraphs: ['Do not misuse the app, attempt unauthorized access, submit fraudulent requests, interfere with security controls, upload unlawful content, or use automated activity that disrupts the service.'] },
      { heading: '22. Intellectual property', paragraphs: ['KABHI branding, software, and website content are protected by applicable intellectual property rights. Restaurant names, menu content, and images remain subject to their owners’ rights.'] },
      { heading: '23. Platform availability', paragraphs: ['The platform may be unavailable for maintenance, updates, provider outages, or other events. KABHI does not guarantee uninterrupted access or that every integration will be available.'] },
      { heading: '24. Reasonable liability provisions', paragraphs: ['To the extent permitted by applicable law, KABHI’s responsibility is limited by the actual role of the marketplace. Restaurants remain responsible for food, preparation, delivery, and their own legal obligations. Any final liability clause requires qualified legal review.'] },
      { heading: '25. Dispute resolution', paragraphs: ['Contact KABHI first to describe the issue. The final governing law, jurisdiction, and dispute-resolution clause are not established by this public page and should be confirmed by qualified legal counsel.'] },
      { heading: '26. Policy updates', paragraphs: ['KABHI may update these terms when the application or policies change. The app can require a new customer terms version before checkout.'] },
      { heading: '27. Contact information', paragraphs: ['Use /contact for questions about these terms. Do not submit passwords or payment-card details through the contact form.'] }
    ],
    related: [
      { label: 'Refund & cancellation policy', path: '/refund-cancellation-policy' },
      { label: 'Platform policies', path: '/platform-policies' },
      { label: 'Privacy Policy', path: '/privacy-policy' },
      { label: 'Contact KABHI', path: '/contact' }
    ]
  },
  'platform-policies': {
    title: 'Platform Policies',
    description: 'Public overview of customer, restaurant, and KABHI responsibilities in the KABHI marketplace.',
    intro: 'This overview explains the current KABHI marketplace model. Detailed legal pages linked below contain the full privacy, terms, WhatsApp, partner, and refund descriptions.',
    updatedAt: '26 December 2026',
    sections: [
      { heading: 'Customer responsibilities', paragraphs: ['Customers must provide accurate account, contact, address, and order information; use the app lawfully; and confirm menu, ingredient, pricing, and delivery details with the restaurant where needed.'] },
      { heading: 'Restaurant responsibilities', paragraphs: ['Restaurants manage their menu, prices, availability, operating status, food preparation, delivery, and customer fulfilment. A restaurant is responsible for the accuracy of the information it supplies.'] },
      { heading: 'KABHI platform responsibilities', paragraphs: ['KABHI provides the marketplace interface, restaurant discovery, order routing, status tools, account and partner workflows, and configured integrations. KABHI does not prepare food or dispatch couriers.'] },
      { heading: 'Restaurant onboarding and approval', paragraphs: ['A restaurant owner submits a registration and accepts the current partner terms. KABHI Admin reviews the application. Approval, account activation, restaurant setup, and menu approval are separate steps; registration does not guarantee acceptance or customer visibility.'] },
      { heading: 'Food listing accuracy', paragraphs: ['Restaurants supply menu names, descriptions, ingredients, prices, and availability. KABHI Admin may review customer-facing menu changes. Customers should confirm allergens and dietary suitability directly with the restaurant.'] },
      { heading: 'Promotion transparency', paragraphs: ['Promotions and offers are shown only when active and supplied by participating restaurants. Eligibility, minimum order, discount, and expiry are checked in the ordering experience.'] },
      { heading: 'Order and communication management', paragraphs: ['Restaurants manage operational order status and fulfilment. KABHI may send configured WhatsApp or in-app notifications. Customer support and restaurant communication must not be used to share passwords or payment-card details.'] },
      { heading: 'Prohibited activities', paragraphs: ['Fraud, unauthorized access, disruption, misleading listings, unsafe use, harassment, and attempts to bypass account or approval controls are prohibited.'] },
      { heading: 'Privacy and data protection', paragraphs: ['Personal information is handled under the Privacy Policy. A customer may submit an access, correction, or deletion request. Restaurant and customer data must be used only for the relevant platform purpose.'] },
      { heading: 'Account suspension', paragraphs: ['Accounts or restaurant access may be suspended or restricted for security, policy, approval, or operational reasons. KABHI should explain the relevant reason where feasible and apply the applicable account workflow.'] },
      { heading: 'Support and complaints', paragraphs: ['Use /contact for general questions, the order support route for order issues, or the data-deletion form for privacy requests. A restaurant-specific operational issue may need to be handled with the restaurant.'] }
    ],
    related: [
      { label: 'Customer Terms', path: '/terms-and-conditions' },
      { label: 'Privacy Policy', path: '/privacy-policy' },
      { label: 'Restaurant Partner Terms', path: '/restaurant-partner-terms' },
      { label: 'Refund & cancellation', path: '/refund-cancellation-policy' }
    ]
  },
  'cookie-policy': {
    title: 'Cookie Policy',
    description: 'Current browser storage, analytics, and third-party script behavior for KABHI.',
    intro: 'This policy explains the browser technologies described by the current KABHI application. It does not claim that every optional provider is active in every deployment.',
    updatedAt: '26 December 2026',
    sections: [
      { heading: '1. Browser storage used by KABHI', paragraphs: ['KABHI uses sessionStorage to hold a pseudonymous analytics session identifier. This identifier helps the application associate product events within the browser session.'] },
      { heading: '2. Analytics configuration', paragraphs: ['The application requests analytics configuration from the API. Google Analytics or Google Tag Manager and Microsoft Clarity are loaded only when their identifiers are configured.'] },
      { heading: '3. Cookies from third parties', paragraphs: ['When enabled, Google Analytics, Google Tag Manager, or Microsoft Clarity may set or read cookies or similar identifiers under the provider’s controls. KABHI does not publish a claim that those providers use only first-party cookies.'] },
      { heading: '4. Do Not Track', paragraphs: ['The analytics service disables initialization when the browser sends Do Not Track: 1. This control applies to KABHI’s analytics initialization.'] },
      { heading: '5. Session and local storage', paragraphs: ['SessionStorage is cleared when the browser session ends or when the user clears site data. The application may also use browser storage for UI or authentication state where required by the relevant feature.'] },
      { heading: '6. Essential functionality', paragraphs: ['Authentication, routing, form state, and security features may rely on browser storage or tokens. Blocking required storage can prevent an application feature from working.'] },
      { heading: '7. Managing browser controls', paragraphs: ['You can block or delete cookies and site data through browser settings. You can also use Do Not Track or privacy extensions. Blocking third-party scripts or storage may affect analytics or optional integrations.'] },
      { heading: '8. Consent and policy updates', paragraphs: ['The public application does not currently present a general cookie-consent banner. If the deployed application adds consent controls or new providers, this policy should be updated to describe them.'] }
    ],
    related: [
      { label: 'Privacy Policy', path: '/privacy-policy' },
      { label: 'Data deletion request', path: '/data-deletion' },
      { label: 'Contact KABHI', path: '/contact' }
    ]
  },
  'whatsapp-policy': {
    title: 'WhatsApp Communication Policy',
    description: 'How KABHI uses WhatsApp for optional OTP authentication and order communication.',
    intro: 'WhatsApp is an optional communication channel in the KABHI application. Sending is enabled only when the deployment is configured and the relevant feature is used.',
    updatedAt: '26 December 2026',
    sections: [
      { heading: '1. Why KABHI uses WhatsApp', paragraphs: ['KABHI uses WhatsApp adapters to provide optional phone verification and order-related templates when configured. WhatsApp can help customers receive a verification code or an order-status update on a phone already used for the service.'] },
      { heading: '2. Current customer-facing workflows', paragraphs: ['The current application includes WhatsApp OTP verification and order-related notifications. The example deployment configuration disables WhatsApp sending and OTP until the provider settings are configured.'] },
      { heading: '3. OTP authentication', paragraphs: ['If WhatsApp OTP is enabled, KABHI can send a one-time verification code to the submitted phone number. The code is short-lived and limited by attempt and resend controls.'] },
      { heading: '4. Order confirmations and status updates', paragraphs: ['When WhatsApp order notifications are enabled, KABHI can send templates for order placement and status changes. Customer order updates are subject to account notification preferences.'] },
      { heading: '5. Customer support responses', paragraphs: ['The current public application does not expose a general WhatsApp support-response workflow. A support response may be delivered through another channel if KABHI separately configures it.'] },
      { heading: '6. Restaurant operational notifications', paragraphs: ['The application can create restaurant WhatsApp events for new orders and cancellations when configured. Restaurant notification preferences control the relevant categories.'] },
      { heading: '7. Message limitations', paragraphs: ['WhatsApp templates are provider-dependent and can fail, be delayed, or be unavailable. KABHI cannot guarantee delivery or read status. In-app order records and the restaurant remain the source for operational questions.'] },
      { heading: '8. Privacy and control', paragraphs: ['WhatsApp messages can contain order or verification information. Customers should protect access to their phone and WhatsApp account. Notification preferences can control eligible WhatsApp order updates, but required security or authentication messages may still be needed.'] },
      { heading: '9. Provider and policy changes', paragraphs: ['Meta WhatsApp policies, templates, account approval, and provider configuration can change. KABHI may stop or change a WhatsApp workflow without representing that every provider feature is active.'] }
    ],
    related: [
      { label: 'Privacy Policy', path: '/privacy-policy' },
      { label: 'Cookie Policy', path: '/cookie-policy' },
      { label: 'Contact KABHI', path: '/contact' }
    ]
  },
  'restaurant-partner-terms': {
    title: 'Restaurant Partner Terms',
    description: 'Public description of the current restaurant registration, approval, activation, and marketplace workflow.',
    intro: 'These terms describe the current partner registration and onboarding workflow. Any final commercial agreement, commission, fee, or payment arrangement must be confirmed in writing by the parties.',
    updatedAt: '26 December 2026',
    notice: 'Commercial, liability, indemnity, governing-law, and dispute clauses require review by a qualified legal adviser before use as a final agreement.',
    sections: [
      { heading: '1. Partner application', paragraphs: ['A restaurant owner or authorized representative submits the public partner registration form. The submission must be accurate and the representative must be authorized to act for the restaurant.'] },
      { heading: '2. Terms acceptance', paragraphs: ['The registration flow requires acceptance of the current partner terms version. The application stores the accepted version and acceptance time.'] },
      { heading: '3. KABHI Admin review', paragraphs: ['The application is reviewed by KABHI Admin. The Admin may request correction or reject the application. Submission does not guarantee acceptance or customer visibility.'] },
      { heading: '4. Approval and activation', paragraphs: ['After approval, KABHI can provide a secure, one-time activation link valid for seven days. The restaurant representative creates a login email and password to activate the account.'] },
      { heading: '5. Restaurant setup', paragraphs: ['An approved restaurant completes its profile, operating details, menu, availability, and service coverage in the restaurant portal. Required setup and menu approval are separate from application approval.'] },
      { heading: '6. Menu approval', paragraphs: ['Customer-facing menu changes can require KABHI Admin review. A menu item may be pending, approved, or rejected. Restaurant information should remain accurate and current.'] },
      { heading: '7. Marketplace responsibility', paragraphs: ['KABHI provides discovery, ordering, status, and configured communication tools. KABHI does not prepare food or dispatch couriers.'] },
      { heading: '8. Restaurant responsibilities', paragraphs: ['Restaurants remain responsible for food preparation, ingredients, allergens, packaging, pricing, availability, customer fulfilment, and their own delivery arrangements.'] },
      { heading: '9. Commercial terms', paragraphs: ['The application does not publish a universal commission or fee schedule. Applicable fees, commissions, payment arrangements, and commercial terms must be discussed and confirmed in writing before onboarding.'] },
      { heading: '10. Suspension and review', paragraphs: ['Restaurant access or customer visibility may be suspended for security, approval, operational, or policy reasons. The application separates registration review, restaurant approval, menu approval, and operating status.'] },
      { heading: '11. Partner privacy', paragraphs: ['Partner registration data is used for verification, administration, and approved customer-facing listing. Partner privacy details are described in the Privacy Policy.'] },
      { heading: '12. Contact', paragraphs: ['Use /contact for partner application questions. Keep the registration ID available when requesting support.'] }
    ],
    related: [
      { label: 'Platform policies', path: '/platform-policies' },
      { label: 'Privacy Policy', path: '/privacy-policy' },
      { label: 'Contact KABHI', path: '/contact' }
    ]
  },
  'refund-cancellation-policy': {
    title: 'Refund & Cancellation Policy',
    description: 'Current KABHI order cancellation behavior and the limits of automatic refund handling.',
    intro: 'This policy describes the current application workflow. It does not promise a refund or cancellation outcome for every order.',
    updatedAt: '26 December 2026',
    sections: [
      { heading: '1. Cancellation request', paragraphs: ['A customer can request cancellation in the app only when the order status permits it and the configured cancellation window has not elapsed. The current default window is five minutes from order creation.'] },
      { heading: '2. Restaurant status', paragraphs: ['The app allows cancellation only for states that can transition to CANCELLED. Once the restaurant has progressed the order, the app may reject the cancellation request.'] },
      { heading: '3. Guest cancellation', paragraphs: ['A guest order can be cancelled through the guest cancellation route when the reference and phone match and the status and time window permit it.'] },
      { heading: '4. Restaurant rejection', paragraphs: ['A restaurant can reject a pending order. The order status and rejection reason are recorded by the app. A rejection is not an automatic refund decision.'] },
      { heading: '5. Payment methods', paragraphs: ['The current app supports cash-to-restaurant and POS-machine payment methods. It does not process card payments or store card details.'] },
      { heading: '6. Refund handling', paragraphs: ['Refund or adjustment handling depends on the payment method, restaurant decision, order status, and the actual payment arrangement. KABHI does not guarantee an automatic refund.'] },
      { heading: '7. After the cancellation window', paragraphs: ['If the app no longer permits cancellation, the customer is directed to contact support. A restaurant or support representative may still review the issue, but this does not create a guaranteed outcome.'] },
      { heading: '8. Support and evidence', paragraphs: ['Use /contact or the relevant order support route and provide the order reference, phone number, and issue. Do not send passwords or payment-card details.'] },
      { heading: '9. Policy review', paragraphs: ['The final refund and cancellation terms should be reviewed by a qualified legal adviser and aligned with the payment method and restaurant agreement.'] }
    ],
    related: [
      { label: 'Customer Terms', path: '/terms-and-conditions' },
      { label: 'Platform policies', path: '/platform-policies' },
      { label: 'Contact KABHI', path: '/contact' }
    ]
  }
};
