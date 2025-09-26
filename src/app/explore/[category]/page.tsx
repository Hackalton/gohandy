
"use client";
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useParams } from 'next/navigation';
import { getProjectsByCategoryFromFirestore } from '@/services/firebaseUtils';
import type { Project } from '@/lib/mock-data';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Loader2 } from 'lucide-react';

const capitalizeFirstLetter = (string: string) => {
  if (!string) return "";
  return string.charAt(0).toUpperCase() + string.slice(1);
};

export default function CategoryPage() {
  const params = useParams();
  const categorySlug = Array.isArray(params.category) ? params.category[0] : params.category;

  const [projects, setProjects] = useState<Project[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [categoryName, setCategoryName] = useState('');

  useEffect(() => {
    if (categorySlug) {
      const decodedCategory = decodeURIComponent(categorySlug);
      // Use decodedCategory directly as it should be Title Cased from the URL
      setCategoryName(decodedCategory); 
      
      const fetchProjects = async () => {
        setIsLoading(true);
        try {
          // decodedCategory is now Title Cased, matching Firestore 'cat' field
          const fetchedProjects = await getProjectsByCategoryFromFirestore(decodedCategory);
          setProjects(fetchedProjects);
        } catch (error) {
          console.error("Error fetching projects by category:", error);
          // Optionally set an error state to display to the user
        } finally {
          setIsLoading(false);
        }
      };
      fetchProjects();
    } else {
      setIsLoading(false);
    }
  }, [categorySlug]);

  const pageDetails: { [key: string]: { title: string; description: string } } = {
    Electrician: { title: "Electricians", description: "Electrify your home with trusted professionals." },
    Carpenter: { title: "Carpenters", description: "Build your dream with skilled craftsmen." },
    Plumber: { title: "Plumbers", description: "Fix leaks and install systems with expert plumbers." },
    Painter: { title: "Painters", description: "Refresh your space with professional painters." },
    "Web Development": { title: "Web Developers", description: "Bring your digital vision to life." },
    "Graphic Design": { title: "Graphic Designers", description: "Stunning visuals for your brand." },
    Photography: { title: "Photographers", description: "Capture your moments beautifully." },
  };
  
  // Use categoryName (which is Title Cased) for lookup
  const currentDetails = pageDetails[categoryName] || { title: categoryName, description: `Find the best ${categoryName} services.` };


  if (isLoading) {
    return (
      <div className="flex justify-center items-center min-h-[calc(100vh-200px)]">
        <Loader2 className="h-12 w-12 animate-spin text-primary" />
        <p className="ml-4 text-lg">Loading {categoryName} services...</p>
      </div>
    );
  }
  
  if (!categorySlug) {
    return <p className="text-center text-destructive">Category not found.</p>;
  }

  return (
    <div className="container mx-auto px-4 py-8">
      <header className="mb-12 text-center">
        <h1 className="text-4xl font-bold text-foreground mb-2">{currentDetails.title}</h1>
        <p className="text-lg text-muted-foreground">{currentDetails.description}</p>
      </header>

      {projects.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {projects.map((project) => {
            const profilePictureSrc = (project.pp && !project.pp.includes('placehold.co')) ? project.pp : undefined;
            return (
              // project.cat is Title Cased
              <Card key={`${project.id}-${project.cat}`} className="flex flex-col overflow-hidden shadow-lg hover:shadow-xl transition-shadow duration-300 rounded-lg">
                <div className="relative w-full h-56">
                  <Image
                    src={project.img || 'https://placehold.co/600x400.png'}
                    alt={`${project.cat} service by ${project.username}`}
                    layout="fill"
                    objectFit="cover"
                    data-ai-hint={`${project.cat.toLowerCase().split(' ').slice(0,2).join(' ')}`}
                  />
                </div>
                <CardHeader className="p-4">
                  <div className="flex items-center space-x-3 mb-2">
                    <Avatar>
                      <AvatarImage src={profilePictureSrc} alt={project.username} data-ai-hint="person avatar" />
                      <AvatarFallback>{(project.username || '').substring(0, 2).toUpperCase() || '??'}</AvatarFallback>
                    </Avatar>
                    <div>
                      <CardTitle className="text-xl">{project.username}</CardTitle>
                      <p className="text-sm text-muted-foreground">{project.cat}</p>
                    </div>
                  </div>
                </CardHeader>
                <CardFooter className="p-4 mt-auto">
                  <Button asChild className="w-full bg-primary hover:bg-primary/90 text-primary-foreground">
                    {/* Use project.cat directly as it's Title Cased */}
                    <Link href={`/gigs/${project.id}/${encodeURIComponent(project.cat)}`}>
                      View Profile & Services
                    </Link>
                  </Button>
                </CardFooter>
              </Card>
            );
          })}
        </div>
      ) : (
        <p className="text-center text-muted-foreground text-lg">
          No {categoryName} services found at the moment. Please check back later.
        </p>
      )}
    </div>
  );
}
