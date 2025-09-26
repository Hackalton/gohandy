
// src/app/page.tsx
"use client";
import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Search, Zap, Wrench, Code2, Loader2 } from 'lucide-react';
import { getAllGigsFromFirestore } from '@/services/firebaseUtils';
import type { Gig } from '@/lib/mock-data';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/auth-context';
import { useToast } from '@/hooks/use-toast';

const PaintingIconSVG = ({ className, strokeWidth = 1.5 }: { className?: string; strokeWidth?: number | string }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="24"
    height="24"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
  >
    <path d="M18.28 3.22a2.5 2.5 0 0 0-3.53 0l-9 9A2.5 2.5 0 0 0 5 14.53l4.97-4.97L18.28 3.22z"/>
    <path d="m19.28 4.22 3.5 3.5"/>
    <path d="M13 9.03V12a2 2 0 0 0 2 2h3"/>
    <path d="M5 21h10"/>
  </svg>
);

const MadeOnHandyConnectCarousel = ({ gigs }: { gigs: Gig[] }) => {
  const carouselItems = gigs
    .slice(0, 5) // Show up to 5 gigs
    .map(gig => gig.coverImage || gig.pp || 'https://placehold.co/240x160.png');

  if (gigs.length === 0) {
      return <p className="text-muted-foreground text-center">No projects to showcase yet.</p>;
  }

  return (
    <div className="overflow-x-auto pb-4">
      <div className="flex space-x-4">
        {carouselItems.map((src, index) => (
          <div key={index} className="flex-shrink-0 w-60 h-40 rounded-lg overflow-hidden shadow-lg">
            <Image
              src={src!}
              alt={`Showcase item ${index + 1}`}
              width={240}
              height={160}
              className="object-cover w-full h-full"
              data-ai-hint="service example"
            />
          </div>
        ))}
      </div>
    </div>
  );
};

const popularServicesList = [
  { name: 'Electrician', IconProvider: Zap, description: "Expert electrical services." },
  { name: 'Plumbing', IconProvider: Wrench, description: "Reliable plumbing solutions." },
  { name: 'Painting', IconProvider: PaintingIconSVG, description: "Professional painting." },
  { name: 'Web Development', IconProvider: Code2, description: "Custom web applications." },
];


export default function HomePage() {
  const [searchTerm, setSearchTerm] = useState('');
  const router = useRouter();
  const { currentUser } = useAuth();
  const { toast } = useToast();
  const [allGigsData, setAllGigsData] = useState<Gig[]>([]);
  const [isLoadingGigs, setIsLoadingGigs] = useState(true);

  useEffect(() => {
    const fetchGigs = async () => {
      setIsLoadingGigs(true);
      try {
        const gigs = await getAllGigsFromFirestore();
        setAllGigsData(gigs);
      } catch (error) {
        console.error("Error fetching all gigs:", error);
        toast({title: "Error", description: "Could not load gig data.", variant: "destructive"});
      } finally {
        setIsLoadingGigs(false);
      }
    };
    fetchGigs();
  }, [toast]);

  const handleSearch = () => {
    if (!searchTerm.trim()) {
      toast({ title: "Search", description: "Please enter a search term." });
      return;
    }
    if (isLoadingGigs || allGigsData.length === 0) {
        toast({ title: "Search", description: "Still loading services, please try again shortly." });
        return;
    }

    const lowerSearchTerm = searchTerm.trim().toLowerCase();
    // Customer location is Title Cased (e.g., "USA")
    const customerLocation: string | undefined = currentUser?.address; 

    let potentialGigs: Gig[] = allGigsData.filter(gig =>
      gig.title.toLowerCase().includes(lowerSearchTerm) ||
      gig.cat.toLowerCase().includes(lowerSearchTerm) || // Category stored in Title Case (e.g. "Electrician")
      (gig.about && gig.about.toLowerCase().includes(lowerSearchTerm)) ||
      (gig.desc && gig.desc.toLowerCase().includes(lowerSearchTerm))
    );

    let finalMatchedGigs: Gig[] = [];

    if (customerLocation) {
      // Seller gig.location is Title Cased
      const gigsInCustomerLocation = potentialGigs.filter(
        gig => gig.location === customerLocation 
      );

      if (gigsInCustomerLocation.length > 0) {
        finalMatchedGigs = gigsInCustomerLocation.sort((a, b) => b.star - a.star);
      } else {
        finalMatchedGigs = potentialGigs.sort((a, b) => b.star - a.star);
      }
    } else {
      finalMatchedGigs = potentialGigs.sort((a, b) => b.star - a.star);
    }

    if (finalMatchedGigs.length > 0) {
      const gigToRedirect = finalMatchedGigs[0];
      // Use gigToRedirect.cat (Title Cased) for the URL
      router.push(`/gigs/${gigToRedirect.userId}/${encodeURIComponent(gigToRedirect.cat)}`);
    } else {
      toast({
        title: "No Results",
        description: `No services found for "${searchTerm}". Try a different search.`,
        variant: "destructive",
      });
    }
  };

  return (
    <div className="space-y-12">
      <section className="text-center bg-primary text-primary-foreground py-16 px-6 rounded-xl shadow-xl">
        <h1 className="text-4xl md:text-5xl font-bold mb-4">
          Scale Your Professional Workforce
        </h1>
        <p className="text-xl md:text-2xl mb-8">
          Connect with skilled service providers for any task.
        </p>        
        <div className="max-w-2xl mx-auto flex">
          <Input
            type="text"
            placeholder="Search for services (e.g., 'electrician')"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="rounded-r-none text-foreground focus:ring-accent"
          />
          <Button onClick={handleSearch} className="rounded-l-none bg-accent hover:bg-accent/90 text-accent-foreground">
            <Search className="mr-2 h-5 w-5" /> Search
          </Button>
        </div>
        <p className="mt-6 text-sm">Trusted by clients all over the country.</p>
      </section>

      <section>
        <h2 className="text-3xl font-bold text-center mb-8 text-foreground">Popular Services</h2>
        {popularServicesList.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
            {popularServicesList.map((service) => {
              const IconToRender = service.IconProvider;            
              return (
                <Card key={service.name} className="overflow-hidden shadow-lg hover:shadow-xl transition-shadow flex flex-col items-center text-center">
                  <CardHeader className="p-6">
                    <IconToRender className="h-16 w-16 text-primary mb-4" strokeWidth={1.5} />
                  </CardHeader>
                  <CardContent className="p-4 pt-0">
                    <CardTitle className="text-xl mb-2">{service.name}</CardTitle>
                    <p className="text-sm text-muted-foreground">{service.description}</p>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        ) : (
          <p className="text-center text-muted-foreground">No popular services to display yet.</p>
        )}
      </section>

      <section className="bg-secondary text-secondary-foreground py-12 px-6 rounded-lg shadow-md">
        <h2 className="text-3xl font-bold text-center mb-8">The Ultimate Solution for Businesses</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-center">
          <div>
            <h3 className="text-xl font-semibold mb-2">Dedicated Support</h3>
            <p>Count on an account manager to find you the right talent.</p>
          </div>
          <div>
            <h3 className="text-xl font-semibold mb-2">Guaranteed Satisfaction</h3>
            <p>Order confidently, with guaranteed refunds for unsatisfactory deliveries.</p>
          </div>
          <div>
            <h3 className="text-xl font-semibold mb-2">Flexible Payments</h3>
            <p>Pay per project or opt for hourly rates for longer-term collaboration.</p>
          </div>
        </div>
      </section>

      <section>
        <h2 className="text-3xl font-bold text-center mb-8 text-foreground">Made on HandyConnect</h2>
        {isLoadingGigs ? (
            <div className="flex justify-center items-center p-10">
                <Loader2 className="h-10 w-10 animate-spin text-primary" />
                <p className="ml-3">Loading showcases...</p>
            </div>
        ) : (
            <MadeOnHandyConnectCarousel gigs={allGigsData} />
        )}
      </section>

      <section className="bg-primary text-primary-foreground py-16 px-6 rounded-xl shadow-xl text-center">
        <h2 className="text-3xl font-bold mb-6">Nearby Services at Your Fingertips</h2>
        <Button size="lg" className="bg-accent hover:bg-accent/90 text-accent-foreground" asChild>
          <Link href="/register">Join HandyConnect Today</Link>
        </Button>
      </section>
    </div>
  );
}
