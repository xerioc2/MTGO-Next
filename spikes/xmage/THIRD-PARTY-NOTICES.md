# Local research runtime notices

This spike uses the separately downloaded official XMage 1.4.63-V2 distribution. No upstream jars, full source checkout, JVM, card artwork or runtime card database is bundled in this repository.

XMage: copyright (c) 2010 betasteward@gmail.com, MIT License. Preserve its copyright and permission notice in any redistribution of the software or substantial portions. The original notice is retained in the extracted server's `LICENSE.txt`; [upstream license](https://github.com/magefree/mage/blob/master/LICENSE.txt).

The bridge was informed by the public `MageClient`, `SessionImpl`, view/callback APIs and upstream headless load tests. These internal APIs are version-dependent, not a stable external support commitment.

Exact-version dependency evidence inspected:

- [JBoss Remoting 2.5.4.SP5 POM](https://repository.jboss.org/nexus/content/groups/public/org/jboss/remoting/jboss-remoting/2.5.4.SP5/jboss-remoting-2.5.4.SP5.pom): header identifies LGPL 2.1-or-later.
- [H2 1.4.197 POM](https://repo.maven.apache.org/maven2/com/h2database/h2/1.4.197/h2-1.4.197.pom): MPL 2.0 or EPL 1.0.
- Gson 2.13.2 embedded POM: Apache-2.0; [upstream license](https://github.com/google/gson/blob/main/LICENSE).
- ORMLite JDBC 5.7 embedded POM: ISC.

Other dependencies and their transitive components still require a complete artifact/license/source-obligation review before packaging. The small JSPF POM does not identify a license; do not infer its terms from XMage's root license. These notes are not redistribution clearance.

Magic card names, rules text, trademarks and artwork have separate rights considerations. No official artwork is fetched or redistributed by this spike; the UI uses original placeholders. No Wizards, Daybreak or XMage endorsement is implied. The independent XMage game has no relationship to an official MTGO account or match.
# M3.3 native choice delivery correction

The portable bridge jar also contains a narrowly rebuilt `mage.server.game.GameSessionPlayer` from inspected source revision `3094d3759325641498c084f912e33b2149e65143` (normalized original SHA-256 `44e4152411b8a3a029b8a669edefeca394beec163e569a8ff4584c836815a986`). `chooseChoice` uses XMage's existing `ClientCallback(..., false)` uncompressed option. Large compressed choice blobs exceeded the preserved 200,000-element array guard; uncompressed native choices retain the exact engine values under the same depth/reference/array/byte policy. No game rules or original jars are changed. `scripts/Prepare-XMageChoices.ps1` verifies the source and packages `choice-runtime-correction.json`. The original XMage MIT license remains included; this project license does not license Magic artwork or other third-party intellectual property.

