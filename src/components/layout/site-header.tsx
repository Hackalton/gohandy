
"use client";
import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useAuth } from '@/contexts/auth-context';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { ChevronDown, LogOut, UserCircle, Briefcase, PlusCircle, MessageSquare, ShoppingCart, LayoutDashboard, Settings, ShieldCheck } from 'lucide-react'; // Added Settings, ShieldCheck

const SiteHeader = () => {
  const { currentUser, logout } = useAuth();

  const profilePictureSrc = currentUser?.pp && !currentUser.pp.includes('placehold.co') 
                            ? currentUser.pp 
                            : undefined;

  return (
    <header className="sticky top-0 z-50 w-full border-b border-border/40 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="container flex h-16 max-w-screen-2xl items-center">
        <Link href="/" className="mr-6 flex items-center space-x-2">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="h-7 w-7 text-primary">
            <path d="M14.25 6.083C14.25 5.21 13.54 4.5 12.667 4.5H9.75C8.877 4.5 8.167 5.21 8.167 6.083V9H7.5C6.672 9 6 9.672 6 10.5V18C6 18.828 6.672 19.5 7.5 19.5H16.5C17.328 19.5 18 18.828 18 18V10.5C18 9.672 17.328 9 16.5 9H15.833V6.083C15.833 5.21 15.123 4.5 14.25 4.5V6.083Z M14.25 9H9.75V6.083C9.75 5.913 9.666 5.773 9.75 5.75H12.667C12.751 5.773 12.667 5.913 12.667 6.083L14.25 9Z" />
            <path d="M4.5 9.75H3V11.25H4.5V9.75Z M4.5 12.75H3V14.25H4.5V12.75Z M4.5 15.75H3V17.25H4.5V15.75Z M21 9.75H19.5V11.25H21V9.75Z M21 12.75H19.5V14.25H21V12.75Z M21 15.75H19.5V17.25H21V15.75Z" />
          </svg>
          <span className="font-bold sm:inline-block text-xl">HandyConnect</span>
        </Link>
        <nav className="flex flex-1 items-center space-x-4">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="text-base">
                Explore <ChevronDown className="ml-1 h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              <DropdownMenuItem asChild>
                <Link href={`/explore/${encodeURIComponent('Carpenter')}`}>Carpenter</Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link href={`/explore/${encodeURIComponent('Electrician')}`}>Electrician</Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link href={`/explore/${encodeURIComponent('Plumber')}`}>Plumber</Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link href={`/explore/${encodeURIComponent('Painter')}`}>Painter</Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link href={`/explore/${encodeURIComponent('Web Development')}`}>Web Development</Link> 
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link href={`/explore/${encodeURIComponent('Graphic Design')}`}>Graphic Design</Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link href={`/explore/${encodeURIComponent('Photography')}`}>Photography</Link>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </nav>
        <div className="flex items-center space-x-2">
          {currentUser ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="relative h-10 w-10 rounded-full">
                  <Avatar className="h-9 w-9">
                    <AvatarImage src={profilePictureSrc} alt={currentUser.username} data-ai-hint="person avatar" />
                    <AvatarFallback>{(currentUser.username || '').substring(0, 2).toUpperCase() || '??'}</AvatarFallback>
                  </Avatar>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuLabel className="flex items-center">
                  {currentUser.username}
                  {currentUser.isAdmin && <ShieldCheck className="ml-2 h-4 w-4 text-primary" title="Admin User" />}
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                {currentUser.isSeller || currentUser.isAdmin ? ( // Admins can also see seller links if they are also sellers, or for general admin purposes
                  <>
                    <DropdownMenuItem asChild>
                      <Link href="/my-gigs" className="flex items-center">
                        <Briefcase className="mr-2 h-4 w-4" /> {currentUser.isAdmin ? "All Gigs" : "My Gigs"}
                      </Link>
                    </DropdownMenuItem>
                    { currentUser.isSeller && // Only show "Add New Gig" if they are actually a seller
                        <DropdownMenuItem asChild>
                        <Link href="/gigs/add" className="flex items-center">
                            <PlusCircle className="mr-2 h-4 w-4" /> Add New Gig
                        </Link>
                        </DropdownMenuItem>
                    }
                  </>
                ) : (
                   <DropdownMenuItem asChild>
                    <Link href="/seller/apply" className="flex items-center">
                      <LayoutDashboard className="mr-2 h-4 w-4" /> Become a Seller
                    </Link>
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem asChild>
                  <Link href="/orders" className="flex items-center">
                    <ShoppingCart className="mr-2 h-4 w-4" /> Orders
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href="/messages" className="flex items-center">
                     <MessageSquare className="mr-2 h-4 w-4" /> Messages
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href="/account-settings" className="flex items-center">
                     <Settings className="mr-2 h-4 w-4" /> Account Settings
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={logout} className="flex items-center cursor-pointer">
                  <LogOut className="mr-2 h-4 w-4" /> Logout
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <>
              <Button variant="ghost" asChild>
                <Link href="/login">Sign In</Link>
              </Button>
              <Button asChild>
                <Link href="/register">Join</Link>
              </Button>
            </>
          )}
        </div>
      </div>
    </header>
  );
};

export default SiteHeader;
