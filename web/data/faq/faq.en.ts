import type { FAQDocument } from '../../lib/types/faq';

const robotaxiApps =
  'Use Kakao T to request the Gangnam late-night robotaxi. The Sangam DMC robotaxi is free on weekdays from 10 a.m. to 5 p.m. local time. On launch day (15 December 2026), service starts at 2 p.m. Use the autonomous driving menu in the Shucle app to select eligible pickup and drop-off points.';

export const faqEn: FAQDocument = {
  items: [
    {
      id: 'q1',
      question: 'How do I ride a Seoul autonomous bus?',
      answer: `Find a listed stop using the Routes page and check the first/last service times. For buses, T-money or a contactless card can be used at the stop where accepted. ${robotaxiApps} A safety operator may be onboard during pilot operations.`,
      sourceTags: ['how-to-ride'],
    },
    {
      id: 'q2',
      question: 'Where can I ride autonomous services in Seoul?',
      answer: 'The site currently lists 11 fixed autonomous bus routes and one on-demand robotaxi service. Stops and listed operating times for fixed routes are checked against a reference date, while fare, reservation and app requirements are shown only when separately confirmed.',
      sourceTags: ['routes.json'],
    },
    {
      id: 'q3',
      question: 'Do I need a reservation?',
      answer: 'Reservation requirements for listed autonomous bus routes have not been separately confirmed, so they are not presented as established facts. For Gangnam Robotaxi, the service is requested through Kakao T at the time of riding. Check the latest official service information before riding.',
      sourceTags: ['routes.json', 'how-to-ride'],
    },
    {
      id: 'q4',
      question: 'Is it free?',
      answer: 'Fare information is shown on this site only when it has been confirmed. Fares for the listed autonomous routes have not been confirmed yet, so please check the fare on Kakao Map or with the operator before riding.',
      sourceTags: ['routes.json'],
    },
    {
      id: 'q5',
      question: 'Does this site provide real-time arrival information?',
      answer: 'On the hub pages (Gangnam Station, Hongik Univ. Station, Dongdaemun Station) and some stop pages, Seoul bus arrival information is fetched when you request it and shown with the time of the query. Other pages show timetable and check-date information only; this site does not refresh screens in real time. Before riding, also check the stop display or the official information.',
      sourceTags: ['data-source'],
    },
    {
      id: 'q6',
      question: 'What should I check before riding?',
      answer: 'Check the first/last service times, day of operation, and current operating status via Kakao Map or the official source. Confirm fare and reservation requirements with the operator. Each route page on this site shows the date its information was checked.',
      sourceTags: ['data-source', 'how-to-ride'],
    },
    {
      id: 'q7',
      question: 'Can international visitors use it?',
      answer: 'Most listed services are public pilot routes. International visitors can usually ride the buses if they follow the route information and use T-money or a contactless card where accepted. The Gangnam Robotaxi service requires the Kakao T app, which is currently a Korean app.',
      sourceTags: ['how-to-ride'],
    },
    {
      id: 'q8',
      question: 'What is the difference between an autonomous bus and a robotaxi?',
      answer: `Autonomous buses run on listed fixed routes with checked stops and listed times. App and reservation requirements may vary by service — if confirmed details are not shown, check the latest official service information before riding. Robotaxis operate on demand in a service area. ${robotaxiApps} Currently, Seoul Autonomous lists 11 fixed bus routes and 1 robotaxi service (Gangnam Robotaxi).`,
      sourceTags: ['routes.json', 'how-to-ride'],
    },
  ],
};
