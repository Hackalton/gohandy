
"use client";
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useAuth } from '@/contexts/auth-context';
import { 
    getOrdersByUserIdFromFirestore, 
    updateOrderInFirestore, 
    addReviewToFirestore, 
    checkIfUserReviewedOrderFromFirestore,
    getUserFromFirestore // To fetch partner details
} from '@/services/firebaseUtils';
import type { Order, Review, User } from '@/lib/mock-data';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogClose } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { ShoppingCart, MessageSquare, CheckCircle, XCircle, Loader2, Hourglass, ThumbsUp, Send, Star, Edit } from 'lucide-react';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar'; // Added Avatar components
import { useToast } from '@/hooks/use-toast';

interface StarRatingInputProps {
  rating: number;
  setRating: (rating: number) => void;
  maxStars?: number;
}

const StarRatingInput: React.FC<StarRatingInputProps> = ({ rating, setRating, maxStars = 5 }) => {
  return (
    <div className="flex space-x-1">
      {[...Array(maxStars)].map((_, index) => {
        const starValue = index + 1;
        return (
          <Star
            key={starValue}
            className={`h-6 w-6 cursor-pointer transition-colors ${
              starValue <= rating ? 'text-yellow-400 fill-yellow-400' : 'text-muted-foreground hover:text-yellow-300'
            }`}
            onClick={() => setRating(starValue)}
          />
        );
      })}
    </div>
  );
};

interface OrderWithPartner extends Order {
    partnerDetails?: User | null;
    hasBeenReviewed?: boolean;
}


export default function OrdersPage() {
  const { currentUser } = useAuth();
  const { toast } = useToast();
  const [orders, setOrders] = useState<OrderWithPartner[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const [isReviewDialogOpen, setIsReviewDialogOpen] = useState(false);
  const [currentOrderForReview, setCurrentOrderForReview] = useState<Order | null>(null);
  const [reviewRating, setReviewRating] = useState(0);
  const [reviewComment, setReviewComment] = useState('');

  useEffect(() => {
    const fetchOrdersAndDetails = async () => {
      if (currentUser) {
        setIsLoading(true);
        try {
          // Fetch all orders where the current user is either customer or seller
          const fetchedOrders = await getOrdersByUserIdFromFirestore(currentUser.id);
          const ordersWithDetails: OrderWithPartner[] = await Promise.all(
            fetchedOrders.map(async (order) => {
              // Determine who the partner is based on the current user's role in *this* order
              const isCurrentUserTheSellerForThisOrder = order.sellerId === currentUser.id;
              const partnerId = isCurrentUserTheSellerForThisOrder ? order.customerId : order.sellerId;
              
              const partnerDetails = await getUserFromFirestore(partnerId.toString());
              
              // Check if the current user (as a customer) has reviewed this order
              const hasBeenReviewed = !isCurrentUserTheSellerForThisOrder 
                                      ? await checkIfUserReviewedOrderFromFirestore(order.orderId, currentUser.id) 
                                      : false; // Sellers don't review orders they fulfilled

              return { ...order, partnerDetails, hasBeenReviewed };
            })
          );
          setOrders(ordersWithDetails);
        } catch (error) {
          console.error("Error fetching orders:", error);
          toast({ title: "Error", description: "Could not fetch orders.", variant: "destructive" });
        } finally {
          setIsLoading(false);
        }
      } else {
        setIsLoading(false);
      }
    };

    fetchOrdersAndDetails();
  }, [currentUser, toast]);

  const getStatusBadgeVariant = (status: Order['status']): "default" | "secondary" | "destructive" | "outline" => {
    switch (status) {
      case 'completed': return 'default'; 
      case 'in progress': return 'secondary'; 
      case 'pending approval': return 'secondary'; 
      case 'pending': return 'outline'; 
      case 'cancelled': return 'destructive'; 
      default: return 'outline';
    }
  };

  const getStatusIcon = (status: Order['status']) => {
    switch (status) {
      case 'completed': return <CheckCircle className="w-4 h-4 text-green-500" />;
      case 'in progress': return <Loader2 className="w-4 h-4 text-blue-500 animate-spin" />;
      case 'pending approval': return <Hourglass className="w-4 h-4 text-yellow-600" />;
      case 'pending': return <Loader2 className="w-4 h-4 text-yellow-500 animate-spin" />;
      case 'cancelled': return <XCircle className="w-4 h-4 text-red-500" />;
      default: return null;
    }
  };
  
  const handleSellerRequestApproval = async (orderId: string) => {
    try {
      await updateOrderInFirestore(orderId, { status: 'pending approval' });
      setOrders(prevOrders => 
        prevOrders.map(order => 
          order.orderId === orderId ? { ...order, status: 'pending approval' } : order
        )
      );
      toast({ title: "Approval Requested", description: "The customer has been notified." });
    } catch (error) {
      toast({ title: "Error", description: "Could not request approval.", variant: "destructive" });
    }
  };

  const handleCustomerApproveCompletion = async (orderId: string) => {
     try {
      await updateOrderInFirestore(orderId, { status: 'completed' });
      setOrders(prevOrders => 
        prevOrders.map(order => 
          order.orderId === orderId ? { ...order, status: 'completed' } : order
        )
      );
      toast({ title: "Order Completed!", description: "You approved the order completion." });
    } catch (error) {
      toast({ title: "Error", description: "Could not approve order.", variant: "destructive" });
    }
  };

  const handleOpenReviewDialog = (order: Order) => {
    setCurrentOrderForReview(order);
    setReviewRating(0);
    setReviewComment('');
    setIsReviewDialogOpen(true);
  };

  const handleReviewSubmit = async () => {
    if (!currentOrderForReview || !currentUser || reviewRating === 0 || !reviewComment.trim()) {
      toast({ title: "Invalid Review", description: "Please provide a rating and a comment.", variant: "destructive" });
      return;
    }

    const reviewPayload: Omit<Review, 'reviewId' | 'reviewDate'> = {
      orderId: currentOrderForReview.orderId,
      gigId: currentOrderForReview.gigId,
      reviewerId: currentUser.id,
      reviewerUsername: currentUser.username,
      reviewerProfilePic: currentUser.pp || 'https://placehold.co/100x100.png',
      sellerId: currentOrderForReview.sellerId,
      rating: reviewRating,
      comment: reviewComment.trim(),
    };

    try {
      await addReviewToFirestore(reviewPayload);
      toast({ title: "Review Submitted!", description: "Thank you for your feedback." });
      setIsReviewDialogOpen(false);
      setCurrentOrderForReview(null); 
      setOrders(prevOrders => prevOrders.map(o => o.orderId === reviewPayload.orderId ? {...o, hasBeenReviewed: true} : o));
    } catch (error) {
      console.error("Error submitting review:", error);
      toast({ title: "Error", description: "Could not submit review.", variant: "destructive" });
    }
  };


  if (isLoading) {
    return (
      <div className="flex justify-center items-center min-h-[calc(100vh-200px)]">
        <Loader2 className="h-12 w-12 animate-spin text-primary" />
        <p className="ml-4 text-lg">Loading your orders...</p>
      </div>
    );
  }

  if (!currentUser) {
    return (
      <div className="text-center py-10">
        <p className="text-lg text-muted-foreground">Please log in to view your orders.</p>
        <Button asChild className="mt-4"><Link href="/login">Login</Link></Button>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8">
      <CardHeader className="text-center mb-8 px-0">
        <CardTitle className="text-3xl font-bold text-foreground">Your Orders</CardTitle>
        <CardDescription>
          View all your service bookings and sales.
        </CardDescription>
      </CardHeader>

      {orders.length === 0 ? (
        <Card className="text-center py-12">
           <CardHeader>
            <ShoppingCart className="mx-auto h-16 w-16 text-muted-foreground mb-4" />
            <CardTitle className="text-2xl">No Orders Yet!</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-muted-foreground">
              You haven't placed or received any orders yet.
            </p>
            {!currentUser.isSeller && ( // Show explore services only if primarily a buyer
                <Button asChild className="mt-6"><Link href="/">Explore Services</Link></Button>
            )}
             {currentUser.isSeller && ( // Show create gig if primarily a seller
                <Button asChild className="mt-6"><Link href="/gigs/add">Create a Gig</Link></Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          {orders.map((order) => {
            const partner = order.partnerDetails;
            const isCurrentUserTheSellerForThisOrder = currentUser.id === order.sellerId;
            const isCurrentUserTheCustomerForThisOrder = currentUser.id === order.customerId;
            
            const partnerProfilePicSrc = (partner?.pp && !partner.pp.includes('placehold.co')) ? partner.pp : undefined;
            const partnerUsername = partner?.username || 'User';

            return (
              <Card key={order.orderId} className="overflow-hidden shadow-lg hover:shadow-xl transition-shadow">
                <div className="md:flex">
                  <div className="md:w-1/3 relative">
                     <Image
                        src={order.gigCoverImage || 'https://placehold.co/300x200.png'}
                        alt={order.gigTitle}
                        width={300}
                        height={200}
                        className="object-cover w-full h-48 md:h-full"
                        data-ai-hint={`${order.gigCategory.toLowerCase().split(' ').slice(0,2).join(' ')}`}
                      />
                  </div>
                  <div className="md:w-2/3 p-4 md:p-6 flex flex-col justify-between">
                    <div>
                      <div className="flex justify-between items-start mb-2">
                        <h3 className="text-xl font-semibold text-foreground hover:text-primary">
                          {/* Use order.gigCategory (Title Cased) for the link */}
                          <Link href={`/gigs/${order.sellerId}/${encodeURIComponent(order.gigCategory)}`}>{order.gigTitle}</Link>
                        </h3>
                        <Badge variant={getStatusBadgeVariant(order.status)} className="flex items-center gap-1 whitespace-nowrap">
                            {getStatusIcon(order.status)} {order.status.charAt(0).toUpperCase() + order.status.slice(1)}
                        </Badge>
                      </div>
                      <p className="text-sm text-muted-foreground mb-1">Order ID: {order.orderId}</p>
                      <p className="text-sm text-muted-foreground mb-1">Date: {new Date(order.orderDate).toLocaleDateString()}</p>
                      <p className="text-lg font-bold text-primary mb-3">${order.price}</p>
                      
                      {partner && (
                        <div className="flex items-center text-sm text-muted-foreground mb-3">
                           <Avatar className="h-6 w-6 mr-2">
                              <AvatarImage src={partnerProfilePicSrc} alt={partnerUsername} data-ai-hint="person avatar small" />
                              <AvatarFallback>{(partnerUsername).substring(0, 2).toUpperCase() || '??'}</AvatarFallback>
                           </Avatar>
                          {isCurrentUserTheSellerForThisOrder ? "Customer: " : "Seller: "} 
                          <span className="text-foreground font-medium ml-1">{partnerUsername}</span>
                        </div>
                      )}
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2 mt-auto pt-3 border-t">
                      {partner && (
                        <Button variant="outline" size="sm" asChild>
                          <Link href={`/messages/${partner.id}`} className="flex items-center">
                            <MessageSquare className="mr-2 h-4 w-4" /> 
                            Message {isCurrentUserTheSellerForThisOrder ? "Customer" : "Seller"}
                          </Link>
                        </Button>
                      )}

                      {isCurrentUserTheSellerForThisOrder && order.status === 'in progress' && (
                        <Button variant="default" size="sm" onClick={() => handleSellerRequestApproval(order.orderId)} className="bg-blue-600 hover:bg-blue-700 text-white">
                          <Send className="mr-2 h-4 w-4" /> Request Customer Approval
                        </Button>
                      )}
                       {isCurrentUserTheSellerForThisOrder && order.status === 'pending approval' && (
                        <Button variant="outline" size="sm" disabled>
                          <Hourglass className="mr-2 h-4 w-4 animate-pulse" /> Awaiting Approval
                        </Button>
                      )}

                      {isCurrentUserTheCustomerForThisOrder && order.status === 'pending approval' && (
                        <Button variant="default" size="sm" onClick={() => handleCustomerApproveCompletion(order.orderId)} className="bg-green-600 hover:bg-green-700 text-white">
                          <ThumbsUp className="mr-2 h-4 w-4" /> Approve & Complete
                        </Button>
                      )}

                      {isCurrentUserTheCustomerForThisOrder && order.status === 'completed' && !order.hasBeenReviewed && (
                        <Button variant="outline" size="sm" onClick={() => handleOpenReviewDialog(order)} className="bg-accent hover:bg-accent/90 text-accent-foreground">
                           <Edit className="mr-2 h-4 w-4" /> Leave a Review
                        </Button>
                      )}
                       {isCurrentUserTheCustomerForThisOrder && order.status === 'completed' && order.hasBeenReviewed && (
                        <Button variant="ghost" size="sm" disabled className="text-muted-foreground">
                           <CheckCircle className="mr-2 h-4 w-4 text-green-500" /> Review Submitted
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {currentOrderForReview && currentUser && (
        <Dialog open={isReviewDialogOpen} onOpenChange={setIsReviewDialogOpen}>
            <DialogContent className="sm:max-w-[425px]">
                <DialogHeader>
                <DialogTitle>Review "{currentOrderForReview.gigTitle}"</DialogTitle>
                <DialogDescription>
                    Share your experience with {currentOrderForReview.sellerUsername}.
                </DialogDescription>
                </DialogHeader>
                <div className="grid gap-4 py-4">
                <div className="grid grid-cols-4 items-center gap-4">
                    <Label htmlFor="rating" className="text-right">Rating</Label>
                    <div className="col-span-3"><StarRatingInput rating={reviewRating} setRating={setReviewRating} /></div>
                </div>
                <div className="grid grid-cols-4 items-center gap-4">
                    <Label htmlFor="comment" className="text-right">Comment</Label>
                    <Textarea id="comment" value={reviewComment} onChange={(e) => setReviewComment(e.target.value)}
                    className="col-span-3 min-h-[100px]" placeholder="Your experience..." />
                </div>
                </div>
                <DialogFooter>
                <DialogClose asChild><Button type="button" variant="outline">Cancel</Button></DialogClose>
                <Button type="button" onClick={handleReviewSubmit} disabled={reviewRating === 0 || !reviewComment.trim()}>Submit</Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
