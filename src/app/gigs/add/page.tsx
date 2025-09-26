
"use client";
import React, { useState, useEffect } from 'react';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/auth-context';
import { addGigToFirestore } from '@/services/firebaseUtils';
import type { Gig } from '@/lib/mock-data';
// Image component is removed as we are not previewing auto-assigned images on this form
import { Loader2, PlusCircle } from 'lucide-react';

interface GigFormData {
  title: string;
  category: string;
  region: string; 
  description: string;
  price: string;
}

export default function AddGigPage() {
  const { toast } = useToast();
  const router = useRouter();
  const { currentUser } = useAuth();

  const [gigData, setGigData] = useState<GigFormData>({
    title: "",
    category: "",
    region: "",
    description: "",
    price: "",
  });

  const [isLoading, setIsLoading] = useState(false);
  const [isAuthorized, setIsAuthorized] = useState(false); 
  const [authCheckComplete, setAuthCheckComplete] = useState(false);

  useEffect(() => {
    if (currentUser !== undefined) { 
        setAuthCheckComplete(true);
        if (currentUser) {
            if (currentUser.isSeller) {
                setIsAuthorized(true);
            } else {
                toast({
                    title: "Access Denied",
                    description: "You must be a seller to add a gig.",
                    variant: "destructive",
                });
                router.push('/'); 
            }
        } else { 
            toast({
                title: "Authentication Required",
                description: "Please log in to add a gig.",
                variant: "destructive",
            });
            router.push('/login');
        }
    }
  }, [currentUser, router, toast]);


  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setGigData({ ...gigData, [name]: value });
  };

  const handleSelectChange = (name: keyof GigFormData) => (value: string) => {
    setGigData({ ...gigData, [name]: value });
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!isAuthorized || !currentUser) {
        toast({ title: "Unauthorized", description: "You cannot perform this action.", variant: "destructive" });
        return;
    }
    if (!gigData.category || !gigData.region) {
        toast({ title: "Missing Fields", description: "Please select a category and region.", variant: "destructive" });
        return;
    }
    setIsLoading(true);
    
    // coverImageFile is removed from payload as image is auto-assigned
    const newGigPayload: Omit<Gig, 'gigId' | 'star' | 'coverImage' | 'createdAt'> = {
        userId: currentUser.id,
        cat: gigData.category,
        pp: currentUser.pp || 'https://placehold.co/100x100.png',
        desc: gigData.description.length > 100 ? gigData.description.substring(0, 97) + "..." : gigData.description,
        price: parseFloat(gigData.price),
        username: currentUser.username,
        title: gigData.title,
        location: gigData.region, 
        about: gigData.description, 
    };
    
    try {
      await addGigToFirestore(newGigPayload); // addGigToFirestore now handles coverImage internally
      toast({
        title: "Gig Added Successfully!",
        description: `Your gig "${gigData.title}" has been listed.`,
      });
      router.push('/my-gigs'); 
    } catch (error) {
      console.error("Error adding gig:", error);
      toast({ title: "Error", description: "Could not add gig. Please try again.", variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  };

  if (!authCheckComplete) {
    return <div className="flex justify-center items-center h-screen"><Loader2 className="h-12 w-12 animate-spin" /><p className="ml-2">Verifying authorization...</p></div>;
  }
  if (!isAuthorized && authCheckComplete && !currentUser) { 
     return <p className="text-center mt-10 text-destructive">Please log in. Redirecting...</p>;
  }
   if (!isAuthorized && authCheckComplete && currentUser && !currentUser.isSeller) { 
     return <p className="text-center mt-10 text-destructive">Access Denied. Redirecting...</p>;
  }
  if (!isAuthorized) { 
     return <p className="text-center mt-10 text-destructive">Access Denied. Redirecting...</p>;
  }


  return (
    <div className="container mx-auto px-4 py-12 max-w-2xl">
      <Card className="shadow-xl">
        <CardHeader className="text-center">
          <PlusCircle className="mx-auto h-12 w-12 text-primary mb-4" />
          <CardTitle className="text-3xl font-bold">Add New Gig</CardTitle>
          <CardDescription>
            Showcase your services to potential customers. The cover image will be automatically assigned based on the category.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <Label htmlFor="title" className="font-semibold">Gig Title</Label>
              <Input
                id="title"
                name="title"
                placeholder="e.g., Professional Logo Design for Your Business"
                value={gigData.title}
                onChange={handleChange}
                required
                className="mt-1"
              />
            </div>

            <div>
              <Label htmlFor="category" className="font-semibold">Gig Category</Label>
              <Select name="category" onValueChange={handleSelectChange('category')} value={gigData.category} required>
                <SelectTrigger id="category" className="mt-1">
                  <SelectValue placeholder="Select a category" />
                </SelectTrigger>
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
                <SelectTrigger id="region" className="mt-1">
                  <SelectValue placeholder="Select a region" />
                </SelectTrigger>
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
              <Textarea
                id="description"
                name="description"
                placeholder="Describe your gig in detail..."
                value={gigData.description}
                onChange={handleChange}
                required
                className="mt-1 min-h-[120px]"
              />
            </div>

            <div>
              <Label htmlFor="price" className="font-semibold">Gig Price ($)</Label>
              <Input
                type="number"
                id="price"
                name="price"
                placeholder="Enter your gig price (e.g., 50)"
                value={gigData.price}
                onChange={handleChange}
                required
                min="1"
                className="mt-1"
              />
            </div>

            {/* Removed Gig Cover Image Upload Section */}

            <Button type="submit" size="lg" className="w-full bg-accent hover:bg-accent/90 text-accent-foreground" disabled={isLoading}>
              {isLoading ? <><Loader2 className="mr-2 h-4 w-4 animate-spin"/> Adding Gig...</> : 'Add Gig'}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
