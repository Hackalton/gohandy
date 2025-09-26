
"use client";
import React, { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { getGigByUserIdAndCategoryFromFirestore, getUserFromFirestore, addOrderToFirestore } from '@/services/firebaseUtils';
import type { Gig, User, Order } from '@/lib/mock-data';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import Image from 'next/image';
import { DollarSign, CreditCard, CheckCircle, AlertTriangle, Loader2 } from 'lucide-react';
import { useAuth } from '@/contexts/auth-context';

import { loadStripe, StripeElementsOptions } from '@stripe/stripe-js';
import { Elements, CardNumberElement, CardExpiryElement, CardCvcElement, useStripe, useElements } from '@stripe/react-stripe-js';

const stripePromise = loadStripe(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY!);

const CARD_ELEMENT_OPTIONS = {
  style: {
    base: {
      color: "#32325d",
      fontFamily: '"Helvetica Neue", Helvetica, sans-serif',
      fontSmoothing: "antialiased",
      fontSize: "16px",
      "::placeholder": {
        color: "#aab7c4",
      },
    },
    invalid: {
      color: "#fa755a",
      iconColor: "#fa755a",
    },
  },
};

interface CheckoutFormProps {
  gig: Gig;
  seller: User;
  onPaymentSuccess: (order: Order) => void;
}

const StripeCheckoutForm: React.FC<CheckoutFormProps> = ({ gig, seller, onPaymentSuccess }) => {
  const stripe = useStripe();
  const elements = useElements();
  const { toast } = useToast();
  const router = useRouter();
  const { currentUser } = useAuth();

  const [fullName, setFullName] = useState(currentUser?.username || '');
  const [email, setEmail] = useState(currentUser?.email || '');
  const [address, setAddress] = useState(currentUser?.address || ''); // Assuming address is for billing for now
  const [isProcessing, setIsProcessing] = useState(false);
  const [paymentError, setPaymentError] = useState<string | null>(null);


  const handleStripeSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!stripe || !elements || !currentUser) {
      toast({ title: "Error", description: "Stripe or user session not initialized.", variant: "destructive" });
      return;
    }

    const cardNumberElement = elements.getElement(CardNumberElement);
    if (!cardNumberElement) {
      toast({ title: "Error", description: "Card number element not found.", variant: "destructive" });
      return;
    }

    setIsProcessing(true);
    setPaymentError(null);

    try {
      const paymentIntentResponse = await fetch('/api/create-payment-intent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
            amount: gig.price, 
            currency: 'usd',
            customerName: fullName,
            customerEmail: email,
        }),
      });

      if (!paymentIntentResponse.ok) {
        const errorData = await paymentIntentResponse.json();
        throw new Error(errorData.error || 'Failed to create payment intent.');
      }
      const { clientSecret } = await paymentIntentResponse.json();

      const { error, paymentIntent } = await stripe.confirmCardPayment(clientSecret, {
        payment_method: {
          card: cardNumberElement,
          billing_details: { name: fullName, email: email, address: {line1: address} }, 
        },
      });

      if (error) {
        setPaymentError(error.message || 'An unexpected error occurred.');
        toast({ title: "Payment Failed", description: error.message, variant: "destructive" });
        setIsProcessing(false);
        return;
      }

      if (paymentIntent?.status === 'succeeded') {
        toast({
          title: "Payment Successful!",
          description: "Your booking has been confirmed.",
        });

        const newOrderPayload: Omit<Order, 'orderId' | 'orderDate'> = {
          gigId: gig.gigId,
          customerId: currentUser.id,
          sellerId: seller.id, // seller.id is numeric
          gigTitle: gig.title,
          gigCategory: gig.cat,
          gigCoverImage: gig.coverImage || 'https://placehold.co/300x200.png',
          customerUsername: currentUser.username,
          customerProfilePic: currentUser.pp || 'https://placehold.co/100x100.png',
          sellerUsername: seller.username,
          sellerProfilePic: seller.pp || 'https://placehold.co/100x100.png',
          status: 'in progress', 
          price: gig.price,
        };
        // The addOrderToFirestore function will handle orderId and orderDate (with serverTimestamp)
        const createdOrder = await addOrderToFirestore(newOrderPayload);
        onPaymentSuccess(createdOrder); 
      } else {
         setPaymentError('Payment not successful. Status: ' + paymentIntent?.status);
         toast({ title: "Payment Issue", description: 'Payment status: ' + paymentIntent?.status, variant: "destructive" });
      }
    } catch (err: any) {
      console.error("Payment processing error:", err);
      setPaymentError(err.message || 'An error occurred during payment processing.');
      toast({ title: "Payment Error", description: err.message, variant: "destructive" });
    } finally {
      setIsProcessing(false);
    }
  };
  
  return (
     <form onSubmit={handleStripeSubmit} className="space-y-6">
        <div>
            <Label htmlFor="fullName" className="font-semibold">Full Name</Label>
            <Input id="fullName" name="fullName" placeholder="Enter your full name" value={fullName} onChange={(e) => setFullName(e.target.value)} required className="mt-1" />
        </div>
        <div>
            <Label htmlFor="email" className="font-semibold">Email Address</Label>
            <Input type="email" id="email" name="email" placeholder="Enter your email" value={email} onChange={(e) => setEmail(e.target.value)} required className="mt-1" />
        </div>
         <div>
            <Label htmlFor="address" className="font-semibold">Address (Optional)</Label>
            <Input id="address" name="address" placeholder="Street address for billing" value={address} onChange={(e) => setAddress(e.target.value)} className="mt-1" />
        </div>

        <Card className="p-4 bg-muted/30 border-dashed">
            <CardHeader className="p-0 pb-2">
                <CardTitle className="text-lg flex items-center"><CreditCard className="w-5 h-5 mr-2 text-primary"/>Card Details</CardTitle>
            </CardHeader>
            <CardContent className="p-0 space-y-3">
                <div>
                    <Label htmlFor="cardNumber">Card Number</Label>
                    <CardNumberElement id="cardNumber" options={CARD_ELEMENT_OPTIONS} className="mt-1 p-2 border rounded-md bg-background"/>
                </div>
                <div className="grid grid-cols-2 gap-4">
                    <div>
                        <Label htmlFor="expiryDate">Expiry Date</Label>
                        <CardExpiryElement id="expiryDate" options={CARD_ELEMENT_OPTIONS} className="mt-1 p-2 border rounded-md bg-background"/>
                    </div>
                    <div>
                        <Label htmlFor="cvv">CVV</Label>
                        <CardCvcElement id="cvv" options={CARD_ELEMENT_OPTIONS} className="mt-1 p-2 border rounded-md bg-background"/>
                    </div>
                </div>
            </CardContent>
        </Card>

        {paymentError && (
            <div className="p-3 bg-destructive/10 text-destructive text-sm rounded-md flex items-center">
                <AlertTriangle className="w-4 h-4 mr-2" /> {paymentError}
            </div>
        )}
        
        <p className="text-xs text-muted-foreground text-center">
            Payments are securely processed by Stripe.
        </p>

        <Button type="submit" size="lg" className="w-full bg-accent hover:bg-accent/90 text-accent-foreground" disabled={isProcessing || !stripe}>
            {isProcessing ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Processing...</> : `Confirm and Pay ($${gig.price})`}
        </Button>
    </form>
  );
};


export default function CheckoutPage() {
  const params = useParams();
  const router = useRouter();
  const { currentUser } = useAuth();

  const userIdParam = Array.isArray(params.userId) ? params.userId[0] : params.userId;
  const categorySlug = Array.isArray(params.category) ? params.category[0] : params.category;
  
  const [gig, setGig] = useState<Gig | null>(null);
  const [seller, setSeller] = useState<User | null>(null);

  const [paymentMethod, setPaymentMethod] = useState("credit-card");
  const [isLoadingPage, setIsLoadingPage] = useState(true);
  const [isPaid, setIsPaid] = useState(false);

  useEffect(() => {
    const fetchCheckoutData = async () => {
      setIsLoadingPage(true); 
      if (userIdParam && categorySlug && typeof userIdParam === 'string') {
        try {
          const numericUserId = parseInt(userIdParam);
          const decodedCategory = decodeURIComponent(categorySlug);
          
          const foundGig = await getGigByUserIdAndCategoryFromFirestore(numericUserId, decodedCategory);
          setGig(foundGig);

          if (foundGig) {
            const foundSeller = await getUserFromFirestore(foundGig.userId.toString());
            setSeller(foundSeller);
          } else {
            setSeller(null);
          }
        } catch (error) {
          console.error("Error fetching checkout data:", error);
          setGig(null);
          setSeller(null);
        }
      } else {
        setGig(null);
        setSeller(null);
      }
      setIsLoadingPage(false);
    };

    if (currentUser !== undefined) { // Ensure currentUser has been resolved by AuthProvider
        fetchCheckoutData();
    } else {
        // Still waiting for auth context to resolve currentUser
        setIsLoadingPage(true);
    }

  }, [userIdParam, categorySlug, currentUser]);

  const handlePaymentSuccess = (newOrder: Order) => {
    // Order already added to Firestore by StripeCheckoutForm
    setIsPaid(true);
    setTimeout(() => {
      router.push('/orders'); 
    }, 3000);
  };


  if (isLoadingPage || currentUser === undefined) { // Also wait for currentUser from auth context
    return (
        <div className="flex justify-center items-center min-h-[calc(100vh-200px)]">
            <Loader2 className="h-12 w-12 animate-spin text-primary" />
            <p className="ml-4 text-lg">Loading checkout details...</p>
        </div>
    );
  }

  if (!gig || !seller) {
    return <p className="text-center mt-10 text-destructive">Gig not found. Unable to proceed with checkout.</p>;
  }
  
  if (isPaid) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-center">
        <CheckCircle className="w-24 h-24 text-green-500 mb-6" />
        <h1 className="text-3xl font-bold mb-4">Payment Successful!</h1>
        <p className="text-muted-foreground mb-8">Your booking for "{gig.title}" has been confirmed.</p>
        <Button onClick={() => router.push('/orders')}>View Your Orders</Button>
      </div>
    );
  }

  const elementsOptions: StripeElementsOptions = {
    appearance: { theme: 'stripe' },
    // clientSecret will be fetched before confirming payment, not needed for Elements provider options.
  };


  return (
    <div className="container mx-auto px-4 py-12 max-w-3xl">
      <Card className="shadow-xl">
        <CardHeader className="text-center">
          <CardTitle className="text-3xl font-bold">Complete Your Booking</CardTitle>
          <CardDescription>Securely pay for "{gig.title}" by {seller.username}.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="mb-8 p-4 border rounded-lg bg-muted/50">
            <h3 className="text-lg font-semibold mb-2">Order Summary</h3>
            <div className="flex items-center space-x-4">
              {gig.coverImage && (
                <Image src={gig.coverImage} alt={gig.title} width={80} height={60} className="rounded-md object-cover" data-ai-hint="service cover"/>
              )}
              <div>
                <p className="font-medium text-foreground">{gig.title}</p>
                <p className="text-sm text-muted-foreground">Service by: {seller.username}</p>
              </div>
              <div className="ml-auto text-xl font-bold text-primary flex items-center">
                <DollarSign className="w-5 h-5 mr-1" />{gig.price}
              </div>
            </div>
          </div>
          
          <div>
              <Label htmlFor="paymentMethod" className="font-semibold">Payment Method</Label>
              <Select onValueChange={setPaymentMethod} value={paymentMethod}>
                <SelectTrigger id="paymentMethod" className="mt-1 mb-6">
                  <SelectValue placeholder="Select a payment method" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="credit-card">Credit Card</SelectItem>
                  <SelectItem value="paypal">PayPal (Mock)</SelectItem>
                  <SelectItem value="bank-transfer">Bank Transfer (Mock)</SelectItem>
                </SelectContent>
              </Select>
          </div>

          {paymentMethod === "credit-card" ? (
             <Elements stripe={stripePromise} options={elementsOptions}>
                <StripeCheckoutForm gig={gig} seller={seller} onPaymentSuccess={handlePaymentSuccess} />
             </Elements>
          ) : paymentMethod === "paypal" ? (
              <form onSubmit={(e) => { e.preventDefault(); alert("PayPal mock payment chosen."); }} className="space-y-6">
                <div>
                  <Label htmlFor="paypalEmail">PayPal Email</Label>
                  <Input type="email" id="paypalEmail" name="paypalEmail" placeholder="Enter your PayPal email" required className="mt-1" />
                </div>
                <Button type="submit" size="lg" className="w-full">Pay with PayPal (Mock)</Button>
              </form>
          ) : paymentMethod === "bank-transfer" ? (
            <div className="text-center p-4 border rounded-md bg-muted/50">
                <p className="font-semibold">Bank Transfer Instructions (Mock)</p>
                <p className="text-sm text-muted-foreground mt-2">Please transfer ${gig.price} to Account: 123-456-789, Bank: MockBank. Use order ID as reference.</p>
                <Button onClick={() => alert("Bank transfer chosen (mock).")} className="mt-4">Acknowledge Transfer</Button>
            </div>
          ) : null}

        </CardContent>
      </Card>
    </div>
  );
}
