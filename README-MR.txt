7STAR CINEMA CANTEEN – SETUP (Windows PC)

1) ZIP extract करा.
2) Node.js LTS install करा: https://nodejs.org/
3) या folder मध्ये .env.example ची copy करून नाव .env ठेवा.
4) Razorpay account तयार करून Dashboard मधून TEST Key ID आणि TEST Key Secret घ्या. ते .env मध्ये भरा. ADMIN_PASSWORD ला स्वतःचा password द्या.
5) Folder उघडा. वरच्या address bar मध्ये cmd लिहून Enter दाबा.
6) Command Prompt मध्ये npm start लिहून Enter दाबा.
7) Customer menu: http://localhost:3000
8) PC orders dashboard: http://localhost:3000/admin

टीप: फक्त HTML वर double-click करून चालणार नाही; server सुरू ठेवावा लागतो. सुरुवातीला Razorpay TEST MODE वापरा. प्रत्यक्ष पैसे घेण्यासाठी Razorpay activation/KYC आणि LIVE keys लागतात. Secret key कोणालाही पाठवू नका. ग्राहकांच्या फोनवरून access हवा असल्यास secure HTTPS hosting/domain वर deploy करणे आवश्यक आहे. Dashboard त्याच server वरून उघडा.
