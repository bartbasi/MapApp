// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

package io.github.bartbasi.mapapp.documents;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;
import static org.junit.Assert.fail;

import org.junit.Test;

public class DocumentNamesTest {

    @Test
    public void collectionNamesAreLowerCaseLettersDigitsAndHyphens() {
        assertTrue(DocumentNames.isCollection("sketches"));
        assertTrue(DocumentNames.isCollection("sketch-view"));
        assertTrue(DocumentNames.isCollection("a"));
        assertTrue(DocumentNames.isCollection("a" + "b".repeat(39)));
        assertFalse(DocumentNames.isCollection("a" + "b".repeat(40)));
        for (String bad : new String[] { null, "", "Sketches", "1sketches", "-a", "sketches/x", "..", ".", "a.b", "a_b", "a b", "sketches\n", "été", "a\\b" }) {
            assertFalse(String.valueOf(bad), DocumentNames.isCollection(bad));
        }
    }

    @Test
    public void idsAreLettersDigitsHyphensAndUnderscores() {
        assertTrue(DocumentNames.isId("a1"));
        assertTrue(DocumentNames.isId("mi2x3k-0a1b2c3d4e5f"));
        assertTrue(DocumentNames.isId("Ab_9-z"));
        assertTrue(DocumentNames.isId("a" + "b".repeat(79)));
        assertFalse(DocumentNames.isId("a" + "b".repeat(80)));
        for (String bad : new String[] { null, "", "../a1", "a/b", "a\\b", ".hidden", "-a", "_a", "a.json", "a1\n", "a1\u0000", "a b", "é" }) {
            assertFalse(String.valueOf(bad), DocumentNames.isId(bad));
        }
    }

    @Test
    public void onlyFilesNamedIdDotJsonAreDocuments() {
        assertEquals("a1", DocumentNames.idOfFile("a1.json"));
        assertNull(DocumentNames.idOfFile(".a1.json.tmp"));
        assertNull(DocumentNames.idOfFile("a1.json.bak"));
        assertNull(DocumentNames.idOfFile("a1.txt"));
        assertNull(DocumentNames.idOfFile(".json"));
        assertNull(DocumentNames.idOfFile("a.b.json"));
        assertNull(DocumentNames.idOfFile(null));
        assertTrue(DocumentNames.isTemp(DocumentNames.tempName("a1")));
        assertFalse(DocumentNames.isTemp(DocumentNames.fileName("a1")));
    }

    @Test
    public void checksThrowWithTheNameQuotedAndControlCharactersHidden() {
        try {
            DocumentNames.checkId("a\nb");
            fail();
        } catch (IllegalArgumentException e) {
            assertEquals("not a document id: \"a?b\"", e.getMessage());
        }
        try {
            DocumentNames.checkCollection("../x");
            fail();
        } catch (IllegalArgumentException e) {
            assertEquals("not a collection name: \"../x\"", e.getMessage());
        }
    }
}
