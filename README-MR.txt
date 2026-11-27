7STAR CINEMA CANTEEN – SETUP (Windows PC)

1) ZIP extract करा.
2) Node.js LTS install करा: https://nodejs.org/
3) .env.example ची copy करून नाव .env ठेवा.
4) .env मधील ADMIN_PASSWORD ला मजबूत, स्वतःचा password द्या. हा password कोणालाही पाठवू नका.
5) Folder उघडा. वरच्या address bar मध्ये cmd लिहून Enter दाबा.
6) Command Prompt मध्ये npm start लिहून Enter दाबा.
7) Customer menu: http://localhost:3000
8) Admin dashboard: http://localhost:3000/admin
9) Admin मध्ये password टाकून Connect करा. तिथून UPI ID, Payee Name, Product ON/OFF, Add/Delete, किंमत आणि फोटो URL बदलता येतो.

महत्त्वाचे:
- फोटो बदलण्यासाठी इंटरनेटवर उपलब्ध HTTPS image URL वापरा.
- Product आणि UPI बदल products.json / settings.json मध्ये जतन होतात.
- Order.json मध्ये ग्राहकांची नावे, मोबाइल नंबर आणि सीट नंबर असतात. हा डेटा सार्वजनिक GitHub repository मध्ये upload करू नका.
- .env आणि Order.json सार्वजनिकपणे share करू नका. .gitignore मध्ये .env वगळले आहे; Order.json सुद्धा GitHub वर टाकू नका.
- पेमेंट UPI app मधून होते; Admin ने खात्यात पैसे जमा झाल्याची खात्री केल्यावरच Paid confirm करावे. वेबसाइट UPI payment आपोआप verify करत नाही.
- ग्राहकांच्या फोनवरून access हवा असल्यास secure HTTPS hosting/domain वर deploy करणे आवश्यक आहे.
