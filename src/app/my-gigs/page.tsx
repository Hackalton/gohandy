
"use client";
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useAuth } from '@/contexts/auth-context';
import { getGigsByUserIdFromFirestore, deleteGigFromFirestore, getAllGigsFromFirestore } from '@/services/firebaseUtils';
import type { Gig } from '@/lib/mock-data';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Star, DollarSign, MapPin, Edit3, Trash2, PlusCircle, Loader2, ShieldCheck } from 'lucide-react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";

export default function MyGigsPage() {
  const { currentUser } = useAuth();
  const { toast } = useToast();
  const [displayedGigs, setDisplayedGigs] = useState<Gig[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [pageTitle, setPageTitle] = useState("My Gigs");

  useEffect(() => {
    const fetchGigs = async () => {
      if (currentUser) {
        setIsLoading(true);
        try {
          if (currentUser.isAdmin) {
            const allGigs = await getAllGigsFromFirestore();
            setDisplayedGigs(allGigs);
            setPageTitle("All Gigs (Admin View)");
          } else if (currentUser.isSeller) {
            const userGigs = await getGigsByUserIdFromFirestore(currentUser.id);
            setDisplayedGigs(userGigs);
            setPageTitle("My Gigs");
          } else {
            setDisplayedGigs([]); 
            setPageTitle("My Gigs"); 
          }
        } catch (error) {
          console.error("Error fetching gigs:", error);
          toast({ title: "Error", description: "Could not fetch gigs.", variant: "destructive" });
        } finally {
          setIsLoading(false);
        }
      } else {
        setIsLoading(false); 
      }
    };

    fetchGigs();
  }, [currentUser, toast]);

  const handleDeleteGig = async (gigId: string, gigUserId: number, category: string) => {
    if (!currentUser) return;

    try {
      await deleteGigFromFirestore(gigId, gigUserId, category);
      setDisplayedGigs(prevGigs => prevGigs.filter(gig => gig.gigId !== gigId));
      toast({
        title: "Gig Deleted",
        description: "The gig has been successfully deleted.",
      });
    } catch (error) {
      console.error("Error deleting gig:", error);
      toast({ title: "Error", description: "Could not delete gig. Please try again.", variant: "destructive"});
    }
  };

  if (isLoading) {
    return (
      <div className="flex justify-center items-center min-h-[calc(100vh-200px)]">
        <Loader2 className="h-12 w-12 animate-spin text-primary" />
        <p className="ml-4 text-lg">Loading gigs...</p>
      </div>
    );
  }

  if (!currentUser) {
     return (
      <div className="text-center py-10">
        <p className="text-lg text-muted-foreground">Please log in to view this page.</p>
        <Button asChild className="mt-4"><Link href="/login">Login</Link></Button>
      </div>
    );
  }
  
  if (!currentUser.isSeller && !currentUser.isAdmin) {
    return (
      <div className="text-center py-10">
        <p className="text-lg text-muted-foreground">You need to be a seller to list or manage gigs.</p>
        <Button asChild className="mt-4"><Link href="/seller/apply">Become a Seller</Link></Button>
      </div>
    );
  }
  
  return (
    <div className="container mx-auto px-4 py-8">
      <div className="flex justify-between items-center mb-8">
        <h1 className="text-3xl font-bold text-foreground flex items-center">
          {pageTitle}
          {currentUser.isAdmin && <ShieldCheck className="ml-3 h-7 w-7 text-primary" />}
        </h1>
        {currentUser.isSeller && ( 
            <Button asChild>
            <Link href="/gigs/add" className="flex items-center">
                <PlusCircle className="mr-2 h-5 w-5" /> Add New Gig
            </Link>
            </Button>
        )}
      </div>

      {displayedGigs.length === 0 ? (
        <Card className="text-center py-12">
          <CardHeader>
            <CardTitle className="text-2xl">No Gigs Found!</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-muted-foreground mb-6">
              {currentUser.isAdmin ? "There are no gigs in the system." : "You haven't created any gigs. Start by adding a new gig."}
            </p>
            {currentUser.isSeller && !currentUser.isAdmin && ( 
                 <Button asChild size="lg">
                    <Link href="/gigs/add">Create Your First Gig</Link>
                </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {displayedGigs.map((gig) => {
            const canManageGig = currentUser.isAdmin || (currentUser.isSeller && currentUser.id === gig.userId);
            return (
              <Card key={gig.gigId} className="flex flex-col overflow-hidden shadow-lg hover:shadow-xl transition-shadow">
                <div className="relative w-full h-48">
                  <Image
                    src={gig.coverImage || gig.pp || 'https://placehold.co/600x400.png'} 
                    alt={gig.title}
                    layout="fill"
                    objectFit="cover"
                    data-ai-hint={`${gig.cat.toLowerCase().split(' ').slice(0,2).join(' ')} cover`}
                  />
                </div>
                <CardHeader className="pb-2">
                  <CardTitle className="text-xl truncate" title={gig.title}>{gig.title}</CardTitle>
                  <CardDescription>
                    {gig.cat}
                    {currentUser.isAdmin && <span className="text-xs text-muted-foreground ml-2">(Seller: {gig.username}, ID: {gig.userId})</span>}
                  </CardDescription>
                </CardHeader>
                <CardContent className="flex-grow space-y-2 text-sm">
                  <p className="text-muted-foreground line-clamp-2">{gig.desc}</p>
                  <div className="flex items-center text-muted-foreground">
                    <DollarSign className="w-4 h-4 mr-1 text-primary" /> Price: ${gig.price}
                  </div>
                  <div className="flex items-center text-muted-foreground">
                    <Star className="w-4 h-4 mr-1 text-yellow-400 fill-yellow-400" /> Rating: {gig.star.toFixed(1)}
                  </div>
                  <div className="flex items-center text-muted-foreground">
                    <MapPin className="w-4 h-4 mr-1 text-primary" /> Location: {gig.location}
                  </div>
                </CardContent>
                <CardFooter className="flex justify-between items-center pt-4 border-t">
                  {canManageGig ? ( 
                    <Button variant="outline" size="sm" asChild>
                      <Link href={`/gigs/edit/${gig.gigId}`} aria-label={`Edit ${gig.title}`}>
                        <Edit3 className="w-4 h-4 mr-1 sm:mr-2" /> <span className="hidden sm:inline">Edit</span>
                      </Link>
                    </Button>
                  ) : <div className="w-[70px]"></div>}
                  
                  {canManageGig ? (
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button variant="destructive" size="sm" aria-label={`Delete ${gig.title}`}>
                          <Trash2 className="w-4 h-4 mr-1 sm:mr-2" /> <span className="hidden sm:inline">Delete</span>
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Are you sure?</AlertDialogTitle>
                          <AlertDialogDescription>
                            This action cannot be undone. This will permanently delete the gig "{gig.title}"
                            {currentUser.isAdmin && currentUser.id !== gig.userId && ` by ${gig.username}`}.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Cancel</AlertDialogCancel>
                          <AlertDialogAction onClick={() => handleDeleteGig(gig.gigId, gig.userId, gig.cat)}>
                            Delete
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  ) : <div className="w-[80px]"></div>}
                  
                   <Button variant="default" size="sm" asChild>
                    <Link href={`/gigs/${gig.userId}/${encodeURIComponent(gig.cat)}`} aria-label={`View ${gig.title}`}>
                      View Gig
                    </Link>
                  </Button>
                </CardFooter>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
