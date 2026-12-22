# TallyPrime verification

The connector accepts Day Book XML on the local machine. Manual XML export works across computers. Confirm the company and dates before importing any records. Use a disposable company for testing.

1. In TallyPrime open the test company and follow the [official XML gateway instructions](https://help.tallysolutions.com/xml-integration/). Enable the HTTP server on port 9000. FinPilot accesses only 127.0.0.1 and does not follow redirects.
2. In FinPilot open [TallyPrime](http://localhost:3000/#tally) and select **Check connection**. This checks TCP availability only. If Tally is on a separate Windows host, use Day Book XML export instead.
3. Set company and dates. Use **Read Day Book** for a read-only XML export request. A valid report does not guarantee eligible transactions. Verify the company and amounts against Day Book. For manual import, open the exported XML file.
4. Select simple Receipt or Payment entries, review and submit. Payment is mapped to expense, so exclude transfers and settlements that are not expenses. Skip ambiguous or unsupported entries. Only distinct numbered vouchers with two balanced ledger entries are eligible. No split postings, sales, purchase, tax allocation or inventory support.
5. Approve each item locally after checking the source. Export only new approved cash entries to avoid reposting previously imported records. Verify all ledger names in the test company. Downloaded XML does not post itself. Verify each imported voucher and ledger balance in TallyPrime before considering the integration verified.

Run `node tests/integration/tally.test.mjs` with Chrome installed to exercise the isolated transport and browser parser. These checks never contact a real company. They validate request shape, date limits, error handling, size limits, UTF-16, receipt/payment round trips and rejected fixtures. The live service was unavailable on the development Mac during verification.
