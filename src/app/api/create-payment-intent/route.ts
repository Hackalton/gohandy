
// src/app/api/create-payment-intent/route.ts
import { NextResponse } from 'next/server';
import Stripe from 'stripe';

// Variable to hold the Stripe client instance
let stripe: Stripe | null = null;

// Initialize Stripe client. This will throw an error if the key is malformed or fundamentally invalid.
// If STRIPE_SECRET_KEY is missing, stripe will remain null and handled in POST.
if (process.env.STRIPE_SECRET_KEY) {
  try {
    stripe = new Stripe(process.env.STRIPE_SECRET_KEY, {
      apiVersion: '2024-06-20',
      appInfo: { // Optional: Helps Stripe identify your app in logs
        name: "HandyConnect",
        version: "0.1.0",
      }
    });
  } catch (e: any) {
    console.error('CRITICAL: Error initializing Stripe SDK. STRIPE_SECRET_KEY might be malformed. Error:', e.message);
    // stripe remains null, POST handler will catch this.
  }
} else {
  console.error('CRITICAL: STRIPE_SECRET_KEY is not set in environment variables. Payment processing will fail.');
  // stripe remains null
}

export async function POST(request: Request) {
  if (!stripe) {
    const errorMessage = process.env.STRIPE_SECRET_KEY
      ? 'Stripe SDK failed to initialize on the server. This could be due to a malformed STRIPE_SECRET_KEY. Check server logs.'
      : 'STRIPE_SECRET_KEY is not configured on the server. Payment processing is disabled.';
    console.error(`create-payment-intent API Error: ${errorMessage}`);
    return NextResponse.json({ error: errorMessage }, { status: 500 });
  }

  try {
    const { amount, currency = 'usd', customerName, customerEmail } = await request.json();

    if (!amount || typeof amount !== 'number' || amount <= 0) {
      return NextResponse.json({ error: 'Invalid amount provided. Amount must be a positive number.' }, { status: 400 });
    }

    let customer;
    // Only create/retrieve Stripe customer if email is provided
    if (customerEmail && typeof customerEmail === 'string') {
        const existingCustomers = await stripe.customers.list({ email: customerEmail, limit: 1 });
        if (existingCustomers.data.length > 0) {
            customer = existingCustomers.data[0];
        } else {
            customer = await stripe.customers.create({
                name: customerName, // customerName can be undefined, Stripe handles it
                email: customerEmail,
            });
        }
    }

    const paymentIntent = await stripe.paymentIntents.create({
      amount: Math.round(amount * 100), // Amount in cents
      currency: currency,
      automatic_payment_methods: { enabled: true },
      customer: customer?.id, // Optional: Associate with a customer
      // metadata: { example_order_id: 'some_order_id' } // Example metadata
    });

    return NextResponse.json({ clientSecret: paymentIntent.client_secret });
  } catch (error: any) {
    console.error('Stripe API Error in create-payment-intent:', error.message); // Log the raw error message
    
    let friendlyMessage = 'Failed to create payment intent due to a server-side issue.';
    let statusCode = 500;

    if (error.type) { // Check if it's a StripeError object
        friendlyMessage = error.message; // Use Stripe's error message directly
        statusCode = error.statusCode || 500;
        if (error.type === 'StripeAuthenticationError') {
             friendlyMessage = 'Authentication with Stripe failed. This often means an invalid or revoked Secret API key. Please check your server configuration.';
        }
    } else if (error.message) {
        // For generic errors not from Stripe SDK directly
        friendlyMessage = error.message;
    }
    
    return NextResponse.json({ error: friendlyMessage }, { status: statusCode });
  }
}
