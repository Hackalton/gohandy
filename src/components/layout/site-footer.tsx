import React from 'react';

const SiteFooter = () => {
  const year = new Date().getFullYear();
  return (
    <footer className="border-t border-border/40 bg-background py-8 text-center text-sm text-muted-foreground">
      <div className="container">
        <p className="text-lg font-semibold text-foreground mb-2">HandyConnect</p>
        <p>&copy; HandyConnect Ltd {year}. All rights reserved.</p>
        {/* Add any other footer links or info here */}
      </div>
    </footer>
  );
};

export default SiteFooter;
