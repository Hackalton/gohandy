
"use client";
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useParams } from 'next/navigation';
import { 
  getGigByUserIdAndCategoryFromFirestore, 
  getUserFromFirestore,
  getReviewsByGigIdFromFirestore
} from '@/services/firebaseUtils';
import type { Gig, User, Review } from '@/lib/mock-data';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Star, MapPin, DollarSign, Briefcase, MessageSquare, Loader2 } from 'lucide-react';
import { useAuth } from '@/contexts/auth-context';

export default function GigDetailPage() {
  const params = useParams();
  const userIdParam = Array.isArray(params.userId) ? params.userId[0] : params.userId;
  const categoryParam = Array.isArray(params.category) ? params.category[0] : params.category;

  const { currentUser } = useAuth();
  
  const [gig, setGig] = useState<Gig | null>(null);
  const [seller, setSeller] = useState<User | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      if (userIdParam && categoryParam) {
        setIsLoading(true);
        try {
          const numericUserId = parseInt(userIdParam);
          // categoryParam from URL is already URL-encoded Title Case string
          // e.g. "Web%20Development"
          const decodedCategory = decodeURIComponent(categoryParam); // Becomes "Web Development"

          // Query Firestore with the Title Cased category
          const fetchedGig = await getGigByUserIdAndCategoryFromFirestore(numericUserId, decodedCategory);
          setGig(fetchedGig);

          if (fetchedGig) {
            const fetchedSeller = await getUserFromFirestore(fetchedGig.userId.toString());
            setSeller(fetchedSeller);
            const fetchedReviews = await getReviewsByGigIdFromFirestore(fetchedGig.gigId);
            setReviews(fetchedReviews);
          } else {
            setSeller(null);
            setReviews([]);
          }
        } catch (error) {
          console.error("Error fetching gig details:", error);
          setGig(null);
          setSeller(null);
          setReviews([]);
        } finally {
          setIsLoading(false);
        }
      } else {
        setIsLoading(false);
      }
    };
    fetchData();
  }, [userIdParam, categoryParam]);

  if (isLoading) {
    return (
      <div className="flex justify-center items-center min-h-[calc(100vh-200px)]">
        <Loader2 className="h-12 w-12 animate-spin text-primary" />
        <p className="ml-4 text-lg">Loading gig details...</p>
      </div>
    );
  }

  if (!gig || !seller) {
    return <p className="text-center text-muted-foreground mt-10">Sorry, this gig could not be found.</p>;
  }
  
  const averageRating = reviews.length > 0 
    ? (reviews.reduce((acc, review) => acc + review.rating, 0) / reviews.length).toFixed(1) 
    : gig.star.toFixed(1); // Fallback to gig's stored star if no reviews loaded, or 0

  const sellerProfilePictureSrc = (seller.pp && !seller.pp.includes('placehold.co')) ? seller.pp : undefined;

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-6">
          <Card className="shadow-xl">
            <CardHeader>
              <CardTitle className="text-3xl font-bold text-primary">{gig.title}</CardTitle>
              <div className="flex items-center space-x-2 text-muted-foreground mt-2">
                <Link href={`/seller/${seller.id}`} className="flex items-center hover:underline">
                  <Avatar className="h-8 w-8 mr-2">
                    <AvatarImage src={sellerProfilePictureSrc} alt={seller.username} data-ai-hint="person avatar"/>
                    <AvatarFallback>{(seller.username || '').substring(0,2).toUpperCase() || '??'}</AvatarFallback>
                  </Avatar>
                  <span>{seller.username}</span>
                </Link>
                <span>&bull;</span>
                <div className="flex items-center">
                  <Star className="w-5 h-5 text-yellow-400 fill-yellow-400 mr-1" />
                  <span>{averageRating} ({reviews.length} reviews)</span>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {gig.coverImage && (
                <div className="relative w-full h-72 md:h-96 rounded-lg overflow-hidden mb-6 shadow-md">
                  <Image
                    src={gig.coverImage}
                    alt={gig.title}
                    layout="fill"
                    objectFit="cover"
                    data-ai-hint={`${gig.cat.toLowerCase().split(' ').slice(0,2).join(' ')} illustrative`}
                  />
                </div>
              )}
              <h2 className="text-2xl font-semibold mb-3 text-foreground">About This Gig</h2>
              <p className="text-muted-foreground whitespace-pre-line leading-relaxed">{gig.about}</p>
              
              <div className="mt-6 border-t pt-6">
                <h3 className="text-xl font-semibold mb-3 text-foreground">Service Details</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-muted-foreground">
                  <div className="flex items-center"><Briefcase className="w-5 h-5 mr-2 text-primary" /> Category: {gig.cat}</div>
                  <div className="flex items-center"><MapPin className="w-5 h-5 mr-2 text-primary" /> Location: {gig.location}</div>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="shadow-xl">
            <CardHeader>
              <CardTitle className="text-2xl font-semibold text-foreground">About The Seller</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center mb-4">
                 <Link href={`/seller/${seller.id}`} className="flex items-center hover:underline">
                    <Avatar className="h-16 w-16 mr-4">
                    <AvatarImage src={sellerProfilePictureSrc} alt={seller.username} data-ai-hint="person avatar"/>
                    <AvatarFallback>{(seller.username || '').substring(0,2).toUpperCase() || '??'}</AvatarFallback>
                    </Avatar>
                    <div>
                    <h3 className="text-xl font-semibold">{seller.username}</h3>
                    </div>
                </Link>
              </div>
              <p className="text-muted-foreground whitespace-pre-line leading-relaxed">{seller.bio || gig.about}</p>
              {currentUser && currentUser.id !== seller.id && (
                <Button asChild className="mt-4">
                  <Link href={`/messages/${seller.id}`} className="flex items-center">
                    <MessageSquare className="mr-2 h-4 w-4"/> Contact {seller.username}
                  </Link>
                </Button>
              )}
            </CardContent>
          </Card>

          <Card className="shadow-xl">
            <CardHeader>
              <CardTitle className="text-2xl font-semibold text-foreground">Reviews ({reviews.length})</CardTitle>
            </CardHeader>
            <CardContent>
              {reviews.length > 0 ? (
                <div className="space-y-6">
                  {reviews.map(review => {
                    const reviewerProfilePicSrc = (review.reviewerProfilePic && !review.reviewerProfilePic.includes('placehold.co')) ? review.reviewerProfilePic : undefined;
                    return (
                      <div key={review.reviewId} className="border-b pb-4 last:border-b-0">
                        <div className="flex items-center mb-2">
                          <Avatar className="h-10 w-10 mr-3">
                            <AvatarImage src={reviewerProfilePicSrc} alt={review.reviewerUsername} data-ai-hint="person avatar"/>
                            <AvatarFallback>{(review.reviewerUsername || '').substring(0,2).toUpperCase() || '??'}</AvatarFallback>
                          </Avatar>
                          <div>
                            <p className="font-semibold">{review.reviewerUsername}</p>
                            <div className="flex items-center">
                              {[...Array(5)].map((_, i) => (
                                <Star key={i} className={`w-4 h-4 ${i < review.rating ? 'text-yellow-400 fill-yellow-400' : 'text-muted-foreground'}`} />
                              ))}
                            </div>
                          </div>
                          <span className="ml-auto text-xs text-muted-foreground">{new Date(review.reviewDate).toLocaleDateString()}</span>
                        </div>
                        <p className="text-muted-foreground text-sm">{review.comment}</p>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-muted-foreground">No reviews yet for this gig.</p>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="lg:col-span-1 space-y-6">
          <Card className="sticky top-24 shadow-xl">
            <CardHeader>
              <CardTitle className="text-2xl font-semibold text-foreground">Service Price</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-baseline justify-center text-4xl font-bold text-primary">
                <DollarSign className="w-7 h-7 mr-1" />
                {gig.price}
                <span className="text-lg font-normal text-muted-foreground ml-1">/service</span>
              </div>
              <p className="text-sm text-muted-foreground text-center">{gig.desc}</p>
              { currentUser && currentUser.id !== gig.userId ? (
                <Button size="lg" className="w-full bg-accent hover:bg-accent/90 text-accent-foreground" asChild>
                    {/* Use gig.cat (Title Cased) for the checkout link's category part */}
                    <Link href={`/checkout/${gig.userId}/${encodeURIComponent(gig.cat)}`}>
                    Continue (${gig.price})
                    </Link>
                </Button>
                ) : currentUser && currentUser.id === gig.userId ? (
                     <p className="text-sm text-muted-foreground text-center">This is your gig.</p>
                ) : (
                 <Button size="lg" className="w-full bg-accent hover:bg-accent/90 text-accent-foreground" asChild>
                    <Link href="/login">Login to Book</Link>
                </Button>
                )
              }
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
