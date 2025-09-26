
"use client";
import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/auth-context';
import { addUserToFirestore, getUserByEmailFromFirestore } from '@/services/firebaseUtils';
import Image from 'next/image';
import { Loader2, UserPlus } from 'lucide-react';


export default function RegisterPage() {
  const { toast } = useToast();
  const router = useRouter();
  const { currentUser } = useAuth();
  
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [profilePictureFile, setProfilePictureFile] = useState<File | null>(null);
  const [profilePicturePreviewUrl, setProfilePicturePreviewUrl] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (currentUser) {
      if (typeof window !== 'undefined') router.push('/');
    }
  }, [currentUser, router]);

  // Cleanup for blob URL
  useEffect(() => {
    return () => {
      if (profilePicturePreviewUrl) {
        URL.revokeObjectURL(profilePicturePreviewUrl);
        console.log("Revoked profile picture preview URL:", profilePicturePreviewUrl);
      }
    };
  }, [profilePicturePreviewUrl]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    // Revoke old blob URL if one exists
    if (profilePicturePreviewUrl) {
      URL.revokeObjectURL(profilePicturePreviewUrl);
      console.log("Revoked old profile picture preview URL:", profilePicturePreviewUrl);
    }
    setProfilePicturePreviewUrl(null); // Reset preview
    setProfilePictureFile(null); // Reset file

    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      if (file.size > 5 * 1024 * 1024) { // 5MB limit
        toast({ title: "File too large", description: "Profile picture must be less than 5MB.", variant: "destructive" });
        e.target.value = ""; // Clear the input
        return;
      }
      setProfilePictureFile(file);
      const newPreviewUrl = URL.createObjectURL(file);
      setProfilePicturePreviewUrl(newPreviewUrl);
      console.log("Created new profile picture preview URL:", newPreviewUrl);
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (password !== confirmPassword) {
      toast({
        title: "Registration Failed",
        description: "Passwords do not match.",
        variant: "destructive",
      });
      return;
    }
    setIsLoading(true);

    try {
      const existingUser = await getUserByEmailFromFirestore(email);
      if (existingUser) {
        toast({
          title: "Registration Failed",
          description: "This email address is already registered.",
          variant: "destructive",
        });
        setIsLoading(false);
        return;
      }

      // Generate a unique ID (e.g., timestamp-based for simplicity in mock,
      // or use Firebase Auth UID in a real app)
      const newUserIdString = Date.now().toString(); 

      const newUserPayload = {
        username,
        email,
        profilePictureFile, // Pass the File object
      };

      console.log("RegisterPage: Submitting user data:", { username, email, hasFile: !!profilePictureFile });
      await addUserToFirestore(newUserIdString, newUserPayload);

      toast({
        title: "Registration Successful!",
        description: "Your account has been created. You can now log in.",
      });
      
      // Navigate to login page after successful registration
      router.push('/login');
    } catch (error: any) {
      console.error("Registration error details:", error);
      let errorMessage = "An error occurred during registration. Please try again.";
      // Check if the error is from our upload utility and use its specific message
      if (error.message && (error.message.includes("Network error or CORS issue") || error.message.includes("Permission denied") || error.message.includes("Upload failed"))) {
        errorMessage = error.message;
      } else if (error.message) {
         errorMessage = error.message; // Use a generic message if it's not a known upload error
      }
      toast({
        title: "Registration Failed",
        description: errorMessage,
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  if (currentUser) {
    // This should ideally not be reached if the useEffect above works correctly
    return <p className="text-center mt-10">Already logged in. Redirecting...</p>;
  }

  return (
    <div className="flex items-center justify-center min-h-[calc(100vh-200px)] py-12">
      <Card className="w-full max-w-md shadow-xl">
        <CardHeader className="text-center">
          <UserPlus className="mx-auto h-12 w-12 text-primary mb-4" />
          <CardTitle className="text-3xl font-bold">Create an Account</CardTitle>
          <CardDescription>Join HandyConnect and find or provide services with ease.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <Label htmlFor="username">Username</Label>
              <Input id="username" placeholder="Choose a username" value={username} onChange={(e) => setUsername(e.target.value)} required />
            </div>
            <div>
              <Label htmlFor="email">Email Address</Label>
              <Input id="email" type="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </div>
            <div>
              <Label htmlFor="password">Password</Label>
              <Input id="password" type="password" placeholder="Create a strong password" value={password} onChange={(e) => setPassword(e.target.value)} required />
            </div>
            <div>
              <Label htmlFor="confirm-password">Confirm Password</Label>
              <Input id="confirm-password" type="password" placeholder="Confirm your password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required />
            </div>
             <div>
              <Label htmlFor="profilePictureFile">Profile Picture (Optional)</Label>
              {profilePicturePreviewUrl && (
                <div className="my-2 flex justify-center">
                  <Image src={profilePicturePreviewUrl} alt="Profile preview" width={100} height={100} className="rounded-full object-cover border" data-ai-hint="person avatar"/>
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
              <p className="text-xs text-muted-foreground mt-1">Max 5MB. PNG, JPG, GIF accepted.</p>
            </div>
            <Button type="submit" className="w-full" disabled={isLoading}>
              {isLoading ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Creating Account...</> : 'Sign Up'}
            </Button>
          </form>
        </CardContent>
        <CardFooter className="text-center text-sm">
          <p>
            Already have an account?{' '}
            <Link href="/login" className="font-medium text-primary hover:underline">
              Sign in now
            </Link>
          </p>
        </CardFooter>
      </Card>
    </div>
  );
}
