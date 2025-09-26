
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
import { updateUserInFirestore, getUserFromFirestore } from '@/services/firebaseUtils'; // Added getUserFromFirestore
import type { User } from '@/lib/mock-data';
import Image from 'next/image';
import { Loader2, Briefcase } from 'lucide-react';

interface SellerApplicationData {
  fullName: string;
  email: string;
  phone: string;
  category: string;
  services: string;
  experience: string;
  bio: string;
  address: string;
  // profilePictureFile is handled by separate state now
  currentProfilePictureUrl?: string; // To store the initial URL from DB
}

export default function ApplySellerPage() {
  const { toast } = useToast();
  const router = useRouter();
  const { currentUser, updateCurrentUser: updateAuthContextUser } = useAuth(); 

  const [formData, setFormData] = useState<SellerApplicationData>({
    fullName: "",
    email: "",
    phone: "",
    category: "",
    services: "",
    experience: "",
    bio: "",
    currentProfilePictureUrl: "https://placehold.co/100x100.png",
    address: "",
  });
  const [profilePictureFile, setProfilePictureFile] = useState<File | null>(null);
  const [newProfilePicturePreviewUrl, setNewProfilePicturePreviewUrl] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isAlreadySeller, setIsAlreadySeller] = useState(false);
  const [authCheckComplete, setAuthCheckComplete] = useState(false);


  useEffect(() => {
    if (currentUser) {
      if (currentUser.isSeller) {
        setIsAlreadySeller(true);
         router.push('/my-gigs'); 
      }
      setFormData(prev => ({
        ...prev,
        fullName: currentUser.username || "",
        email: currentUser.email || "",
        phone: currentUser.phone || "",
        category: currentUser.category || "",
        services: currentUser.services || "",
        experience: currentUser.experience ? currentUser.experience.toString() : "",
        bio: currentUser.bio || "",
        address: currentUser.address || "",
        currentProfilePictureUrl: currentUser.pp || "https://placehold.co/100x100.png",
      }));
      setProfilePictureFile(null); // Reset file on load
      setNewProfilePicturePreviewUrl(null); // Reset preview on load
    } else if (authCheckComplete && currentUser === null) { 
        toast({
          title: "Authentication Required",
          description: "Please log in to apply to be a seller.",
          variant: "destructive",
        });
        router.push('/login');
    }
     if (currentUser !== undefined) {
        setAuthCheckComplete(true);
    }
  }, [currentUser, router, toast, authCheckComplete]);

  // Cleanup for new blob URL
  useEffect(() => {
    return () => {
      if (newProfilePicturePreviewUrl) {
        URL.revokeObjectURL(newProfilePicturePreviewUrl);
      }
    };
  }, [newProfilePicturePreviewUrl]);


  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData({ ...formData, [name]: value });
  };

  const handleSelectChange = (name: keyof Omit<SellerApplicationData, 'currentProfilePictureUrl'>) => (value: string) => {
    setFormData({ ...formData, [name]: value });
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (newProfilePicturePreviewUrl) { // Revoke old blob URL
      URL.revokeObjectURL(newProfilePicturePreviewUrl);
    }
    setNewProfilePicturePreviewUrl(null);
    setProfilePictureFile(null);

    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      if (file.size > 5 * 1024 * 1024) { // 5MB limit
        toast({ title: "File too large", description: "Profile picture must be less than 5MB.", variant: "destructive" });
        e.target.value = ""; 
        return;
      }
      setProfilePictureFile(file);
      setNewProfilePicturePreviewUrl(URL.createObjectURL(file));
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!currentUser) {
      toast({ title: "Error", description: "You must be logged in.", variant: "destructive" });
      return;
    }
    setIsLoading(true);
    
    try {
      const userDataToUpdate: Partial<User> & { profilePictureFile?: File | null } = {
        isSeller: true,
        username: formData.fullName,
        email: formData.email,
        phone: formData.phone,
        category: formData.category,
        services: formData.services,
        experience: parseInt(formData.experience) || 0,
        bio: formData.bio,
        address: formData.address,
        profilePictureFile: profilePictureFile, // Pass the separate file state
      };
      
      await updateUserInFirestore(currentUser.id.toString(), userDataToUpdate);
      
      const updatedUser = await getUserFromFirestore(currentUser.id.toString());
      if (updatedUser) updateAuthContextUser(updatedUser);

      toast({
        title: "Application Submitted!",
        description: "Congratulations! You are now a seller. You can start adding your gigs.",
      });
      
      router.push('/my-gigs');
    } catch (error) {
      console.error("Error submitting seller application:", error);
      toast({ title: "Error", description: "Could not submit application. Please try again.", variant: "destructive"});
    } finally {
      setIsLoading(false);
    }
  };
  

  if (!authCheckComplete) {
    return <div className="flex justify-center items-center h-screen"><Loader2 className="h-12 w-12 animate-spin" /><p className="ml-2">Loading user data...</p></div>;
  }

  if (isAlreadySeller) {
    return <p className="text-center mt-10">You are already a seller. Redirecting to your gigs...</p>;
  }

  if (!currentUser) {
     return <p className="text-center mt-10">Please log in to apply. Redirecting...</p>;
  }

  const displayImageUrl = newProfilePicturePreviewUrl || formData.currentProfilePictureUrl;

  return (
    <div className="container mx-auto px-4 py-12 max-w-2xl">
      <Card className="shadow-xl">
        <CardHeader className="text-center">
          <Briefcase className="mx-auto h-12 w-12 text-primary mb-4" />
          <CardTitle className="text-3xl font-bold">Become a HandyConnect Seller</CardTitle>
          <CardDescription>
            Fill out the form below to start offering your services.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <Label htmlFor="fullName" className="font-semibold">Full Name</Label>
              <Input id="fullName" name="fullName" placeholder="Enter your full name" value={formData.fullName} onChange={handleChange} required className="mt-1"/>
            </div>

            <div>
              <Label htmlFor="email" className="font-semibold">Email Address</Label>
              <Input type="email" id="email" name="email" placeholder="Enter your email" value={formData.email} onChange={handleChange} required className="mt-1"/>
            </div>

            <div>
              <Label htmlFor="phone" className="font-semibold">Phone Number</Label>
              <Input type="tel" id="phone" name="phone" placeholder="Enter your phone number" value={formData.phone} onChange={handleChange} required className="mt-1"/>
            </div>
            
            <div>
              <Label htmlFor="profilePictureFile" className="font-semibold">Profile Picture</Label>
               {displayImageUrl && (
                <div className="my-2 flex justify-center">
                  <Image src={displayImageUrl} alt="Profile preview" width={100} height={100} className="rounded-full object-cover border" data-ai-hint="person avatar"/>
                </div>
              )}
              <Input
                type="file"
                id="profilePictureFile"
                name="profilePictureFile"
                onChange={handleFileChange}
                accept="image/png, image/jpeg, image/gif"
                className="mt-1 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-primary/10 file:text-primary hover:file:bg-primary/20"
              />
              <p className="text-xs text-muted-foreground mt-1">Update your profile picture. Max 5MB.</p>
            </div>


            <div>
              <Label htmlFor="category" className="font-semibold">Primary Service Category</Label>
              <Select name="category" onValueChange={handleSelectChange('category')} value={formData.category} required>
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
              <Label htmlFor="address" className="font-semibold">Your Region</Label>
               <Select name="address" onValueChange={handleSelectChange('address')} value={formData.address} required>
                <SelectTrigger id="address" className="mt-1"><SelectValue placeholder="Select your region" /></SelectTrigger>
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
              <Label htmlFor="services" className="font-semibold">Specific Services Offered</Label>
              <Input id="services" name="services" placeholder="e.g., Electrical installations, repairs, logo design" value={formData.services} onChange={handleChange} required className="mt-1"/>
            </div>

            <div>
              <Label htmlFor="experience" className="font-semibold">Years of Experience</Label>
              <Input type="number" id="experience" name="experience" placeholder="e.g., 5" value={formData.experience} onChange={handleChange} required min="0" className="mt-1"/>
            </div>

            <div>
              <Label htmlFor="bio" className="font-semibold">Tell Us About Yourself (Bio)</Label>
              <Textarea id="bio" name="bio" placeholder="Describe your skills, background, and why you'd be a great seller." value={formData.bio} onChange={handleChange} required className="mt-1 min-h-[100px]" />
            </div>

            <Button type="submit" size="lg" className="w-full bg-accent hover:bg-accent/90 text-accent-foreground" disabled={isLoading}>
              {isLoading ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Submitting...</> : 'Submit Application'}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
