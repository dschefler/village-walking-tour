// PASEO Terms of Use and Release of Liability, text exactly as supplied by the
// client (Friends of State Street). Do not edit the wording here without the
// client's approval. Raising `version` makes every visitor accept again.
import type { TourTerms } from './types';

export const PASEO_TERMS: TourTerms = {
  version: '1.0',
  effective: 'December 7, 2026',
  title: 'PASEO Terms of Use and Release of Liability',

  gate: {
    heading: 'Before you start your walk',
    paragraphs: [
      'PASEO is a self-guided tour. You walk at your own risk, on public streets with traffic, cyclists, uneven sidewalks and crowds. Keep your eyes up, obey traffic signals and stay off private property.',
      'By continuing, you agree to the PASEO Terms of Use and Release of Liability, which include a release of claims against Friends of State Street (FSS), including claims for its own negligence.',
    ],
    checkbox:
      'I have read and agree to the Terms of Use and Release of Liability. I am 18 or older, or I am the parent or legal guardian of each minor using PASEO with me and I agree on their behalf.',
    button: 'Continue',
  },

  // Spanish screen text supplied by the client (December 8, 2026), verbatim
  gateTranslations: {
    es: {
      heading: 'Antes de comenzar tu recorrido',
      paragraphs: [
        'PASEO es un recorrido que puedes realizar por tu cuenta. Caminas bajo tu propia responsabilidad por calles públicas donde hay tráfico, ciclistas, banquetas irregulares y mucha gente. Mantente atento a tu entorno, respeta las señales de tránsito y no ingreses a propiedades privadas.',
        'Al continuar, aceptas los Términos de Uso y la Exención de Responsabilidad de PASEO, que incluyen la renuncia a presentar reclamaciones contra Friends of State Street (FSS), incluso por reclamaciones relacionadas por su propia negligencia.',
      ],
      checkbox:
        'He leído y acepto los Términos de Uso y la Exención de Responsabilidad. Tengo 18 años o más, o soy el padre, madre o tutor legal de cada menor que utiliza PASEO conmigo, y acepto estos términos en su nombre.',
      button: 'Continuar',
    },
  },

  summary: {
    heading: 'Key terms at a glance',
    note: 'This summary is for convenience only; the full Terms below control.',
    items: [
      ['Walk at your own risk.', 'You choose when, where and how to walk. Watch for traffic and hazards, not your screen.'],
      ['You release Friends of State Street (FSS).', 'You give up claims against FSS for injury, loss or damage during a tour, including claims based on our negligence, except as the law does not allow.'],
      ['Content is provided as is.', 'Maps, directions, hours and history may be out of date or wrong.'],
      ['Places on the tour are not ours.', 'Businesses and properties featured in PASEO are independent of us.'],
      ['Personal, noncommercial use only.', 'Paid tours and other commercial use need our written permission.'],
      ['Minors.', 'A parent or guardian must agree on behalf of anyone under 18.'],
      ['California law applies.', 'Disputes go to court in Santa Barbara County.'],
    ],
  },

  notice:
    'PLEASE READ CAREFULLY. THESE TERMS INCLUDE AN ASSUMPTION OF RISK AND A RELEASE OF LIABILITY (SECTIONS 4 AND 5), WHICH AFFECT YOUR LEGAL RIGHTS, INCLUDING YOUR RIGHT TO SUE FOR NEGLIGENCE.',

  sections: [
    {
      heading: '1. Agreement to these Terms',
      blocks: [
        'PASEO is a free, self-guided walking tour app provided by Friends of State Street, a California Nonprofit Corporation with offices located at 133 E. De La Guerra St., Suite 327, Santa Barbara, CA 93101 (“FSS,” “we” or “us”). By checking the acceptance box, or by downloading, accessing or using PASEO, you agree to these Terms. If you do not agree, do not use PASEO.',
      ],
    },
    {
      heading: '2. Personal, noncommercial use',
      blocks: [
        'PASEO is provided for your personal, noncommercial use only. We grant you a limited, revocable, non-exclusive, non-transferable license to use PASEO and its content for that purpose. You may not use PASEO or its content for paid guided tours, resale, advertising or any other commercial purpose without our prior written permission and, where applicable, the permission of the respective copyright holders.',
      ],
    },
    {
      heading: '3. Ownership of content',
      blocks: [
        'All photographs, illustrations, maps, written content, audio narration and curated tours in PASEO are owned by FSS or used with permission of their owners, and are protected by copyright and other laws. You may not copy, reproduce, distribute, republish, modify, record, scrape or create derivative works from PASEO content except as these Terms allow. The name PASEO and our logos may not be used without our written permission. We reserve all rights not expressly granted.',
      ],
    },
    {
      heading: '4. Assumption of risk',
      blocks: [
        'You understand that walking a tour on public streets and sidewalks involves risks of property damage, personal injury and, in rare cases, death. These risks include, without limitation:',
        [
          'motor vehicles, bicycles, e-bikes, scooters and other traffic, including on pedestrian areas and at crossings;',
          'uneven, broken, wet or obstructed pavement, curbs, steps, construction zones and street furniture;',
          'distraction from looking at or listening to a phone while walking;',
          'crowds, special events, animals, and the conduct of other people, including criminal acts;',
          'weather, heat, darkness and poor visibility;',
          'physical exertion, and any health condition you may have;',
          'conditions on property owned or controlled by others; and',
          'inaccurate, outdated or incomplete directions, maps, GPS positions, hours or other content.',
        ],
        'You choose whether, when, where and how to walk. YOU KNOWINGLY AND VOLUNTARILY ASSUME ALL OF THESE RISKS, BOTH KNOWN AND UNKNOWN, EVEN IF CAUSED BY THE NEGLIGENCE OF THE RELEASED PARTIES.',
      ],
    },
    {
      heading: '5. Release of liability',
      blocks: [
        'TO THE FULLEST EXTENT ALLOWED BY LAW, YOU RELEASE, WAIVE AND DISCHARGE FSS AND ITS DIRECTORS, OFFICERS, EMPLOYEES, VOLUNTEERS, CONTRACTORS AND AGENTS (THE "RELEASED PARTIES") FROM ANY AND ALL CLAIMS, LIABILITIES AND DAMAGES FOR PERSONAL INJURY, ILLNESS, DEATH, OR LOSS OF OR DAMAGE TO PROPERTY ARISING OUT OF OR RELATED TO YOUR USE OF PASEO OR PARTICIPATION IN ANY PASEO TOUR, INCLUDING CLAIMS CAUSED IN WHOLE OR IN PART BY THE NEGLIGENCE OF THE RELEASED PARTIES. You agree not to sue the Released Parties on any claim released here.',
        'This release does not apply to claims arising from the gross negligence, willful misconduct or fraud of a Released Party, or to any other liability that California law does not allow to be released.',
        'You expressly waive the benefit of California Civil Code section 1542, which states: "A general release does not extend to claims that the creditor or releasing party does not know or suspect to exist in his or her favor at the time of executing the release and that, if known by him or her, would have materially affected his or her settlement with the debtor or released party."',
      ],
    },
    {
      heading: '6. Your responsibilities',
      blocks: [
        'While using PASEO, you agree to:',
        [
          'stop walking before looking at or interacting with your screen;',
          'obey all traffic laws, signals and posted signs, and use crosswalks;',
          'stay on public rights of way and enter private property only where open to the public and permitted;',
          'use PASEO only if you are physically able to walk the route safely; and',
          'comply with all applicable laws and the rules of any property you visit.',
        ],
      ],
    },
    {
      heading: '7. Third-party places and businesses',
      blocks: [
        'PASEO features places, businesses, artworks and properties that FSS does not own, operate or control. Their owners are not our agents, and a feature in PASEO is not an endorsement or a representation about their safety, hours, accessibility or services. Your dealings with them are solely between you and them.',
      ],
    },
    {
      heading: '8. Content provided "as is"',
      blocks: [
        'PASEO AND ALL CONTENT ARE PROVIDED "AS IS" AND "AS AVAILABLE," WITHOUT WARRANTIES OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING WARRANTIES OF ACCURACY, MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NON-INFRINGEMENT. Routes, directions, maps, locations, hours and historical information may be incomplete, inaccurate or out of date, and PASEO may be unavailable or contain errors. Always use your own judgment and follow on-site conditions and signage.',
      ],
    },
    {
      heading: '9. Limitation of liability',
      blocks: [
        'TO THE FULLEST EXTENT ALLOWED BY LAW, THE RELEASED PARTIES WILL NOT BE LIABLE FOR ANY INDIRECT, INCIDENTAL, SPECIAL, CONSEQUENTIAL OR PUNITIVE DAMAGES, AND THEIR TOTAL LIABILITY FOR ANY CLAIM ARISING FROM PASEO WILL NOT EXCEED ONE HUNDRED U.S. DOLLARS (US $100). This section does not limit liability that California law does not allow to be limited.',
      ],
    },
    {
      heading: '10. Indemnity',
      blocks: [
        "You agree to indemnify, defend and hold harmless the Released Parties from any claims, losses, damages and expenses, including reasonable attorneys' fees, brought by a third party and arising from (a) your breach of these Terms, (b) your violation of any law or the rights of any third party, or (c) your negligent or wrongful conduct while using PASEO.",
      ],
    },
    {
      heading: '11. Minors',
      blocks: [
        "Anyone under 18 may use PASEO only with the agreement of a parent or legal guardian. By accepting these Terms for a minor, you represent that you are that minor's parent or legal guardian, and you agree to these Terms, including the assumption of risk and release, on the minor's behalf and on your own behalf. You are responsible for supervising the minor throughout any tour.",
      ],
    },
    {
      heading: '12. Changes to PASEO and these Terms',
      blocks: [
        'We may change, suspend or discontinue PASEO, or any tour or content, at any time. We may update these Terms and will ask you to accept the updated version in the app. The version you accepted governs your use until you accept a new one.',
      ],
    },
    {
      heading: '13. Governing law and venue',
      blocks: [
        'These Terms are governed by the laws of the State of California, without regard to conflict-of-law rules. Any dispute arising from these Terms or PASEO must be brought exclusively in the Superior Court of California, County of Santa Barbara, and you consent to its jurisdiction.',
      ],
    },
    {
      heading: '14. Severability and entire agreement',
      blocks: [
        'These Terms are intended to be as broad and inclusive as California law permits. If any provision is held invalid or unenforceable, it will be enforced to the maximum extent permitted, and the rest of these Terms will remain in full force. These Terms are the entire agreement between you and FSS about PASEO. Our failure to enforce a provision is not a waiver of it.',
      ],
    },
    {
      heading: '15. Contact',
      blocks: [
        'Friends of State Street · 133 E. De La Guerra St., Suite 327, Santa Barbara, CA 93101 · info@friendsofstatestreet.org',
      ],
    },
  ],
};
