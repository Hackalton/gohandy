
"use client";
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/contexts/auth-context';
import { getChatsForUserFromFirestore, getUserFromFirestore } from '@/services/firebaseUtils';
import type { User, Message } from '@/lib/mock-data'; // Message type for lastMessage structure
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { MessageSquarePlus, Loader2 } from 'lucide-react';
import { Timestamp } from 'firebase/firestore';


interface ChatPreview {
  chatId: string;
  partner: User;
  lastMessageText?: string;
  lastMessageTimestamp?: number; // Store as milliseconds
}

export default function MessagesListPage() {
  const { currentUser } = useAuth();
  const [chats, setChats] = useState<ChatPreview[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchChats = async () => {
      if (currentUser) {
        setIsLoading(true);
        try {
          const rawChats = await getChatsForUserFromFirestore(currentUser.id);
          const chatPreviews = await Promise.all(
            rawChats.map(async (chatDoc) => {
              const partnerIdNum = chatDoc.participants.find((id: number) => id !== currentUser.id);
              if (!partnerIdNum) return null;

              const partner = await getUserFromFirestore(partnerIdNum.toString());
              if (!partner) return null;
              
              let lastTimestampMillis;
              if (chatDoc.lastMessageTimestamp instanceof Timestamp) {
                  lastTimestampMillis = chatDoc.lastMessageTimestamp.toMillis();
              } else if (typeof chatDoc.lastMessageTimestamp === 'number') {
                  lastTimestampMillis = chatDoc.lastMessageTimestamp;
              }


              return {
                chatId: chatDoc.chatId,
                partner,
                lastMessageText: chatDoc.lastMessageText,
                lastMessageTimestamp: lastTimestampMillis,
              };
            })
          );
          
          const validChats = chatPreviews.filter(Boolean) as ChatPreview[];
          validChats.sort((a,b) => (b.lastMessageTimestamp || 0) - (a.lastMessageTimestamp || 0));
          setChats(validChats);

        } catch (error) {
          console.error("Error fetching chats:", error);
          // Handle error display if necessary
        } finally {
          setIsLoading(false);
        }
      } else {
        setIsLoading(false);
      }
    };

    if (currentUser !== undefined) { // Only fetch if currentUser is resolved (not initial undefined state)
        fetchChats();
    }
  }, [currentUser]);

  if (isLoading || currentUser === undefined) {
    return (
      <div className="flex justify-center items-center min-h-[calc(100vh-200px)]">
        <Loader2 className="h-12 w-12 animate-spin text-primary" />
        <p className="ml-4 text-lg">Loading conversations...</p>
      </div>
    );
  }

  if (!currentUser) {
    return (
      <div className="text-center py-10">
        <p className="text-lg text-muted-foreground">Please log in to view your messages.</p>
        <Button asChild className="mt-4">
          <Link href="/login">Login</Link>
        </Button>
      </div>
    );
  }
  
  return (
    <div className="container mx-auto px-4 py-8 max-w-2xl">
      <Card className="shadow-xl">
        <CardHeader>
          <CardTitle className="text-2xl font-bold text-center">Your Conversations</CardTitle>
        </CardHeader>
        <CardContent>
          {chats.length === 0 ? (
            <div className="text-center py-10">
              <MessageSquarePlus className="mx-auto h-16 w-16 text-muted-foreground mb-4" />
              <p className="text-muted-foreground">You have no active conversations.</p>
            </div>
          ) : (
            <ul className="space-y-4">
              {chats.map(({ chatId, partner, lastMessageText, lastMessageTimestamp }) => {
                const partnerProfilePictureSrc = (partner.pp && !partner.pp.includes('placehold.co')) ? partner.pp : undefined;
                return (
                  <li key={chatId}>
                    <Link href={`/messages/${partner.id}`}>
                      <div className="flex items-center p-4 border rounded-lg hover:bg-muted/50 transition-colors cursor-pointer">
                        <Avatar className="h-12 w-12 mr-4">
                          <AvatarImage src={partnerProfilePictureSrc} alt={partner.username} data-ai-hint="person avatar" />
                          <AvatarFallback>{(partner.username || '').substring(0, 2).toUpperCase() || '??'}</AvatarFallback>
                        </Avatar>
                        <div className="flex-1">
                          <h3 className="font-semibold">{partner.username}</h3>
                          {lastMessageText && (
                            <p className="text-sm text-muted-foreground truncate max-w-xs">
                              {lastMessageText}
                            </p>
                          )}
                        </div>
                        {lastMessageTimestamp && (
                          <span className="text-xs text-muted-foreground">
                            {new Date(lastMessageTimestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        )}
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
