// assets/js/config.js
// Global, non-secret configuration shared by every page.
// The SECRET key must never live here — only in Netlify environment
// variables, read server-side inside netlify/functions/*.js.

window.HAYVO_CONFIG = {
  // Replace with your live/test Stripe PUBLISHABLE key (starts with pk_).
  // Only needed if you later add Stripe.js elements on-page; the current
  // checkout flow redirects to Stripe Hosted Checkout, so this is optional.
  STRIPE_PUBLISHABLE_KEY: 'pk_test_REPLACE_WITH_YOUR_PUBLISHABLE_KEY',

  API: {
    products: '/.netlify/functions/get-products',
    product: '/.netlify/functions/get-product',
    checkout: '/.netlify/functions/create-checkout'
  },

  COMPANY: {
    name: 'HAYVO LIMITED',
    email: 'info@hayvolimited.shop',
    phone: '+44 7828 735144',
    address: '3 Dorchester Close, Wirral, CH49 7QB, United Kingdom'
  }
};
