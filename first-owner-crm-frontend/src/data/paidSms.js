/* ----- Paid SMS gateway settings (defaults) ----- */

export const defaultSmsSettings = {
  automation: false,               // Paid SMS Automation
  provider: '',                    // Provider Name
  httpMethod: 'GET',               // GET | POST
  countryCode: '91',               // Default Country Code
  senderId: '',                    // Sender ID
  dltTemplateId: '',               // DLT Template ID (optional)
  apiKey: '',                      // API Key / Token
  apiUrlTemplate: '',
  postBodyTemplate: '',

  registrationSms: false,          // Registration SMS trigger
  paymentSms: false,               // Payment SMS trigger
  orderConfirmSms: false,        // Order Confirm SMS trigger

  registrationTemplate: '',
  paymentTemplate: '',
  orderConfirmTemplate: '',
}

export const httpMethods = ['GET', 'POST']

/* URL placeholders shown under the API URL template */
export const apiPlaceholders = [
  '(API_KEY)', '(MOBILE)', '(MESSAGE)', '(SENDER_ID)', '(DLT_TEMPLATE_ID)', '(COUNTRY_CODE)',
]

/* Template placeholders shown under the message templates */
export const templatePlaceholders = [
  '(name)', '(service)', '(date)', '(amount)', '(pending)', '(registration_no)',
]

/* Sample values used to render a live preview of each template */
export const sampleValues = {
  '(name)': 'Customer Name',
  '(service)': 'Service Name',
  '(date)': '18 Jul 2026',
  '(amount)': '12,500',
  '(pending)': '7,500',
  '(registration_no)': 'FO-2041',
}

/* Replace (placeholder) tokens with values from a map */
export function fillTemplate(template, values = sampleValues) {
  if (!template) return ''
  return template.replace(/\([a-z_]+\)/gi, (token) => values[token] ?? token)
}

/* SMS logs start empty — populated when a test / trigger SMS is sent */
export const initialSmsLogs = []
