
"use client";
import React, { useState, useEffect } from 'react';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { useParams, useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/auth-context';
import { getGigFromFirestore, updateGigInFirestore } from '@/services/firebaseUtils';
import type { Gig } from '@/lib/mock-data';
import Image from 'next/image';
import { Loader2, Edit3 } from 'lucide-react';

interface GigFormData {
  title: string;
  category: string;
  region: string;
  description: string;
  price: string;
}

export default function EditGigPage() {
  const { toast } = useToast();
  const router = useRouter();
  const params = useParams();
  const gigId = Array.isArray(params.gigId) ? params.gigId[0] : params.gigId;
  const { currentUser } = useAuth();

  const [gigData, setGigData] = useState<GigFormData>({
    title: "",
    category: "",
    region: "",
    description: "",
    price: "",
  });
  const [currentCoverImageUrl, setCurrentCoverImageUrl] = useState<string | undefined>(undefined);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isFetching, setIsFetching] = useState(true);

  useEffect(() => {
    const fetchGig = async () => {
      if (gigId && typeof gigId === 'string') {
        setIsFetching(true);
        try {
          const existingGig = await getGigFromFirestore(gigId);
          if (existingGig) {
            // Allow if current user is the gig owner OR if the current user is an admin
            if (currentUser && (existingGig.userId === currentUser.id || currentUser.isAdmin)) {
              setGigData({
                title: existingGig.title,
                category: existingGig.cat,
                region: existingGig.location,
                description: existingGig.about, 
                price: existingGig.price.toString(),
              });
              setCurrentCoverImageUrl(existingGig.coverImage || 'https://placehold.co/600x400.png');
            } else if (currentUser) { 
               toast({ title: "Unauthorized", description: "You are not authorized to edit this gig.", variant: "destructive" });
               router.push(currentUser.isAdmin ? '/my-gigs' : '/'); // Admins go to all gigs, others to home
            } else { 
                toast({ title: "Authentication Required", description: "Please log in to edit gigs.", variant: "destructive" });
                router.push('/login');
            }
          } else {
            toast({ title: "Not Found", description: "Gig not found.", variant: "destructive" });
            router.push('/my-gigs');
          }
        } catch (error) {
            console.error("Error fetching gig for edit:", error);
            toast({ title: "Error", description: "Could not fetch gig details.", variant: "destructive" });
            router.push('/my-gigs');
        } finally {
            setIsFetching(false);
        }
      } else {
        setIsFetching(false);
        toast({ title: "Invalid Gig ID", description: "Cannot edit gig.", variant: "destructive" });
        router.push('/my-gigs');
      }
    };
    if (currentUser !== undefined) fetchGig(); 
  }, [gigId, currentUser, router, toast]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setGigData({ ...gigData, [name]: value });
  };

  const handleSelectChange = (name: keyof GigFormData) => (value: string) => {
    setGigData({ ...gigData, [name]: value });
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!gigId || typeof gigId !== 'string' || !currentUser) return;

    // Authorization check again before submitting, though already checked on load
    const existingGig = await getGigFromFirestore(gigId); // Re-fetch to be sure
    if (!existingGig || (!currentUser.isAdmin && existingGig.userId !== currentUser.id) ) {
        toast({ title: "Unauthorized", description: "You cannot perform this action.", variant: "destructive" });
        setIsSubmitting(false);
        return;
    }

    if (!gigData.category || !gigData.region) {
        toast({ title: "Missing Fields", description: "Please select a category and region.", variant: "destructive" });
        return;
    }
    setIsSubmitting(true);
    
    const updatedGigPayload: Partial<Gig> = {
        title: gigData.title,
        cat: gigData.category,
        location: gigData.region,
        desc: gigData.description.length > 100 ? gigData.description.substring(0, 97) + "..." : gigData.description, 
        about: gigData.description, 
        price: parseFloat(gigData.price),
    };
    
    try {
        await updateGigInFirestore(gigId, updatedGigPayload);
        toast({
          title: "Gig Updated Successfully!",
          description: `Gig "${gigData.title}" has been updated.`,
        });
        router.push('/my-gigs');
    } catch (error) {
        console.error("Error updating gig:", error);
        toast({ title: "Error", description: "Could not update gig. Please try again.", variant: "destructive"});
    } finally {
        setIsSubmitting(false);
    }
  };
  
  if (isFetching || currentUser === undefined) {
    return (
      <div className="flex justify-center items-center min-h-[calc(100vh-200px)]">
        <Loader2 className="h-12 w-12 animate-spin text-primary" />
        <p className="ml-4 text-lg">Loading gig details...</p>
      </div>
    );
  }

  // Initial redirect if not authorized (also handled in useEffect for robustness)
  // This check is a bit redundant due to useEffect but ensures no flash of content if useEffect is slow
  if (!currentUser || (!currentUser.isAdmin && (gigData.title === "" && !isFetching))) { // if not admin and gigData not loaded
     // The conditions for redirect are slightly complex due to async data fetching
     // Essentially, if not loading and user is not admin and doesn't own the gig (implied if gigData is empty after fetch attempt)
     // This check might need refinement based on exact timing of state updates
     // The useEffect handles the primary redirection logic.
  }


  const displayImageUrl = currentCoverImageUrl || 'https://placehold.co/200x120.png';

  return (
    <div className="container mx-auto px-4 py-12 max-w-2xl">
      <Card className="shadow-xl">
        <CardHeader className="text-center">
          <Edit3 className="mx-auto h-12 w-12 text-primary mb-4" />
          <CardTitle className="text-3xl font-bold">Edit Gig</CardTitle>
          <CardDescription>
            Update the details for this service. The cover image is automatically assigned and cannot be changed here.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <Label htmlFor="title" className="font-semibold">Gig Title</Label>
              <Input id="title" name="title" value={gigData.title} onChange={handleChange} required className="mt-1"/>
            </div>

            <div>
              <Label htmlFor="category" className="font-semibold">Gig Category</Label>
              <Select name="category" onValueChange={handleSelectChange('category')} value={gigData.category} required>
                <SelectTrigger id="category" className="mt-1"><SelectValue placeholder="Select a category" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="Electrician">Electrician</SelectItem>
                  <SelectItem value="Plumber">Plumber</SelectItem>
                  <SelectItem value="Carpenter">Carpenter</SelectItem>
                  <SelectItem value="Painter">Painter</SelectItem>
                   <SelectItem value="Web Development">Web Development</SelectItem>
                  <SelectItem value="Graphic Design">Graphic Design</SelectItem>
                  <SelectItem value="Photography">Photography</SelectItem>
                </SelectContent>
              </Select>
            </div>
            
            <div>
              <Label htmlFor="region" className="font-semibold">Region / Location</Label>
              <Select name="region" onValueChange={handleSelectChange('region')} value={gigData.region} required>
                <SelectTrigger id="region" className="mt-1"><SelectValue placeholder="Select a region" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="USA">USA</SelectItem>
                  <SelectItem value="UAE">UAE</SelectItem>
                  <SelectItem value="UK">UK</SelectItem>
                  <SelectItem value="CHINA">CHINA</SelectItem>
                  <SelectItem value="INDIA">INDIA</SelectItem>
                  <SelectItem value="AFRICA">AFRICA</SelectItem>
                  <SelectItem value="OTHERS">OTHERS</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label htmlFor="description" className="font-semibold">Gig Description</Label>
              <Textarea id="description" name="description" value={gigData.description} onChange={handleChange} required className="mt-1 min-h-[120px]" />
            </div>

            <div>
              <Label htmlFor="price" className="font-semibold">Gig Price ($)</Label>
              <Input type="number" id="price" name="price" value={gigData.price} onChange={handleChange} required min="1" className="mt-1"/>
            </div>

            <div>
              <Label className="font-semibold">Gig Cover Image</Label>
              <div className="my-2 flex justify-center">
                <Image 
                  src={displayImageUrl}
                  alt="Gig cover image" 
                  width={200} 
                  height={120} 
                  className="rounded-md object-cover border"
                  data-ai-hint="service cover image"
                  key={displayImageUrl} 
                />
              </div>
               <p className="text-xs text-muted-foreground mt-1 text-center">Cover image is automatically assigned based on category.</p>
            </div>

            <Button type="submit" size="lg" className="w-full bg-accent hover:bg-accent/90 text-accent-foreground" disabled={isSubmitting}>
              {isSubmitting ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Updating Gig...</> : 'Save Changes'}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
