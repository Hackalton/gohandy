
"use client";
import React, { useState, useEffect } from 'react';
import { Button } from "@/components/ui/button";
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
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/auth-context';
import { deleteUserAccountFromFirestore } from '@/services/firebaseUtils';
import { Loader2, ShieldAlert } from 'lucide-react';

export default function AccountSettingsPage() {
  const { toast } = useToast();
  const router = useRouter();
  const { currentUser, logout, isLoading: authIsLoading } = useAuth(); // Renamed isLoading to authIsLoading to avoid conflict
  const [isDeleting, setIsDeleting] = useState(false); // Renamed isLoading to isDeleting

  useEffect(() => {
    // Redirect if auth has loaded and there's no current user
    if (!authIsLoading && !currentUser) {
      toast({ title: "Unauthorized", description: "Please log in to access account settings.", variant: "destructive"});
      router.push('/login');
    }
  }, [currentUser, authIsLoading, router, toast]);


  const handleDeleteAccount = async () => {
    if (!currentUser) {
      toast({ title: "Error", description: "You must be logged in to delete an account.", variant: "destructive" });
      return;
    }
    setIsDeleting(true);
    try {
      await deleteUserAccountFromFirestore(currentUser.id.toString());
      toast({
        title: "Account Deleted",
        description: "Your account and associated data have been successfully deleted.",
      });
      logout(); // Log the user out from the auth context
      // No need to router.push here, logout will set currentUser to null, and useEffect will redirect.
    } catch (error) {
      console.error("Error deleting account:", error);
      toast({ title: "Error", description: "Could not delete your account. Please try again.", variant: "destructive" });
    } finally {
      setIsDeleting(false);
    }
  };

  // Show loading spinner if auth is still resolving or if currentUser is null (and redirect is about to happen)
  if (authIsLoading || !currentUser) {
     return (
        <div className="flex justify-center items-center min-h-[calc(100vh-200px)]">
            <Loader2 className="h-12 w-12 animate-spin text-primary" />
            <p className="ml-4 text-lg">Loading settings or redirecting...</p>
        </div>
    );
   }


  return (
    <div className="container mx-auto px-4 py-12 max-w-2xl">
      <Card className="shadow-xl">
        <CardHeader className="text-center">
          <ShieldAlert className="mx-auto h-12 w-12 text-destructive mb-4" />
          <CardTitle className="text-3xl font-bold">Account Settings</CardTitle>
          <CardDescription>Manage your account preferences and data.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-8">
          <section>
            <h2 className="text-xl font-semibold mb-3 text-destructive">Delete Account</h2>
            <p className="text-muted-foreground mb-4">
              Permanently delete your account and all associated data, including your profile,
              gigs (if you are a seller), and reviews you've written. This action cannot be undone.
            </p>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="destructive" disabled={isDeleting}>
                  {isDeleting ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Deleting...</> : 'Delete My Account'}
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
                  <AlertDialogDescription>
                    This action cannot be undone. This will permanently delete your
                    account and remove all your data from our servers.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction onClick={handleDeleteAccount} className="bg-destructive hover:bg-destructive/90">
                    Yes, Delete Account
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </section>
          {/* Add other account settings sections here in the future */}
        </CardContent>
      </Card>
    </div>
  );
}
