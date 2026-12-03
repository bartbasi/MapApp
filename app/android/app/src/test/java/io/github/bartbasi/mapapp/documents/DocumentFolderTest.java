// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

package io.github.bartbasi.mapapp.documents;

import static org.junit.Assert.assertArrayEquals;
import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;
import static org.junit.Assert.fail;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Comparator;
import java.util.List;
import org.junit.Rule;
import org.junit.Test;
import org.junit.rules.TemporaryFolder;

/** The same behaviour as src/platform/documents.test.ts asks of every store, plus what only files can do. */
public class DocumentFolderTest {

    @Rule
    public TemporaryFolder tmp = new TemporaryFolder();

    private File root() throws IOException {
        return new File(tmp.getRoot(), "documents");
    }

    private static List<String> rows(List<DocumentFolder.Entry> entries) {
        List<String> out = new ArrayList<>();
        for (DocumentFolder.Entry e : entries) out.add(e.id + "=" + e.text + (e.readable ? "" : " (unreadable)"));
        out.sort(Comparator.naturalOrder());
        return out;
    }

    private static void write(File f, byte[] data) throws IOException {
        f.getParentFile().mkdirs();
        try (FileOutputStream out = new FileOutputStream(f)) {
            out.write(data);
        }
    }

    @Test
    public void putsGetsListsAndDeletesByIdCollectionByCollection() throws IOException {
        DocumentFolder s = new DocumentFolder(root());
        assertEquals(List.of(), rows(s.list("sketches")));
        assertNull(s.get("sketches", "a1"));
        s.put("sketches", "a1", "{\"n\":1}");
        s.put("sketches", "b2", "{\"n\":2}");
        s.put("settings", "a1", "{\"other\":true}");
        assertEquals("{\"n\":1}", s.get("sketches", "a1"));
        assertEquals(List.of("a1={\"n\":1}", "b2={\"n\":2}"), rows(s.list("sketches")));
        s.put("sketches", "a1", "{\"n\":3}");
        assertEquals("{\"n\":3}", s.get("sketches", "a1"));
        s.delete("sketches", "a1");
        s.delete("sketches", "not-there");
        s.delete("never-made", "x");
        assertEquals(List.of("b2={\"n\":2}"), rows(s.list("sketches")));
        assertEquals("{\"other\":true}", s.get("settings", "a1"));
    }

    @Test
    public void keepsOneFilePerDocumentWhereTheContractSays() throws IOException {
        DocumentFolder s = new DocumentFolder(root());
        String text = "{\"name\":\"Lot é — 🌲\"}";
        s.put("sketches", "a1", text);
        File f = new File(root(), "sketches/a1.json");
        assertTrue(f.isFile());
        assertArrayEquals(text.getBytes(StandardCharsets.UTF_8), java.nio.file.Files.readAllBytes(f.toPath()));
        assertEquals(List.of("a1.json"), Arrays.asList(new File(root(), "sketches").list()));
        assertEquals(text, s.get("sketches", "a1"));
    }

    @Test
    public void refusesNamesThatAreNotSafeAndWritesNothingForThem() throws IOException {
        DocumentFolder s = new DocumentFolder(root());
        String[][] bad = { { "Sketches", "a1" }, { "sketches", "../a1" }, { "sketches", "a/b" }, { "..", "a1" }, { "", "a1" }, { "sketches", "" }, { "sketches", null }, { null, "a1" } };
        for (String[] b : bad) {
            try {
                s.put(b[0], b[1], "{}");
                fail(Arrays.toString(b));
            } catch (IllegalArgumentException expected) {
                // refused
            }
            try {
                s.get(b[0], b[1]);
                fail(Arrays.toString(b));
            } catch (IllegalArgumentException expected) {
                // refused
            }
            try {
                s.delete(b[0], b[1]);
                fail(Arrays.toString(b));
            } catch (IllegalArgumentException expected) {
                // refused
            }
        }
        try {
            s.list("../x");
            fail();
        } catch (IllegalArgumentException expected) {
            // refused
        }
        assertFalse(root().exists());
        assertEquals(0, tmp.getRoot().list().length);
    }

    @Test
    public void aLeftoverTemporaryFileNeitherHidesNorHarmsTheDocument() throws IOException {
        DocumentFolder s = new DocumentFolder(root());
        s.put("sketches", "a1", "{\"v\":1}");
        // A write of a new version that stopped half way: the app was killed before the rename.
        File leftover = new File(root(), "sketches/" + DocumentNames.tempName("a1"));
        write(leftover, "{\"v\":2, \"half".getBytes(StandardCharsets.UTF_8));
        // A leftover of a document that never existed.
        File orphan = new File(root(), "sketches/" + DocumentNames.tempName("z9"));
        write(orphan, "{".getBytes(StandardCharsets.UTF_8));

        assertEquals("{\"v\":1}", s.get("sketches", "a1"));
        assertEquals(List.of("a1={\"v\":1}"), rows(s.list("sketches")));
        assertFalse("list clears the leftover", leftover.exists());
        assertFalse(orphan.exists());

        write(leftover, "junk".getBytes(StandardCharsets.UTF_8));
        s.put("sketches", "a1", "{\"v\":3}");
        assertEquals("{\"v\":3}", s.get("sketches", "a1"));
        assertFalse(leftover.exists());
    }

    @Test
    public void aWriteThatFailsHalfWayLeavesTheOldDocumentWholeAndSaysWhy() throws IOException {
        DocumentFolder s = new DocumentFolder(root()) {
            @Override
            protected void writeAndSync(File file, byte[] data) throws IOException {
                try (FileOutputStream out = new FileOutputStream(file)) {
                    out.write(data, 0, data.length / 2);
                }
                throw new IOException("write failed: ENOSPC (No space left on device)");
            }
        };
        new DocumentFolder(root()).put("sketches", "a1", "{\"v\":1}");
        try {
            s.put("sketches", "a1", "{\"v\":2,\"long\":\"" + "x".repeat(100) + "\"}");
            fail();
        } catch (IOException e) {
            assertTrue(e.getMessage().contains("No space left"));
            assertEquals("The phone's storage is full: write failed: ENOSPC (No space left on device)", UserDocumentsPlugin.storageMessage(e));
        }
        assertEquals("{\"v\":1}", s.get("sketches", "a1"));
        assertEquals(List.of("a1.json"), Arrays.asList(new File(root(), "sketches").list()));
    }

    @Test
    public void aFileThatCannotBeReadIsStillListedSoItCanBeDeleted() throws IOException {
        DocumentFolder s = new DocumentFolder(root());
        s.put("sketches", "good", "{\"ok\":true}");
        // Not UTF-8: a stray byte in the middle.
        write(new File(root(), "sketches/bad.json"), new byte[] { '{', '"', 'a', '"', ':', (byte) 0xff, '}' });
        // A folder where a document should be: it cannot be read at all.
        assertTrue(new File(root(), "sketches/folder.json").mkdirs());
        // Files that are not documents are left out.
        write(new File(root(), "sketches/notes.txt"), "{}".getBytes(StandardCharsets.UTF_8));
        write(new File(root(), "sketches/a.b.json"), "{}".getBytes(StandardCharsets.UTF_8));

        assertEquals(List.of("bad={\"a\":�} (unreadable)", "folder= (unreadable)", "good={\"ok\":true}"), rows(s.list("sketches")));
        assertEquals("{\"a\":�}", s.get("sketches", "bad"));
        try {
            s.get("sketches", "folder");
            fail();
        } catch (IOException e) {
            assertEquals("document folder cannot be read", e.getMessage());
        }
        s.delete("sketches", "bad");
        assertFalse(new File(root(), "sketches/bad.json").exists());
    }

    @Test
    public void refusesADocumentTooLargeAndReadsOnlyTheFirstPartOfOne() throws IOException {
        DocumentFolder s = new DocumentFolder(root());
        try {
            s.put("sketches", "big", "\"" + "x".repeat(DocumentFolder.MAX_BYTES) + "\"");
            fail();
        } catch (IOException e) {
            assertTrue(e.getMessage().contains("the most is"));
        }
        assertNull(s.get("sketches", "big"));
        byte[] huge = new byte[DocumentFolder.MAX_BYTES + 10];
        Arrays.fill(huge, (byte) 'x');
        write(new File(root(), "sketches/huge.json"), huge);
        List<DocumentFolder.Entry> got = s.list("sketches");
        assertEquals(1, got.size());
        assertFalse(got.get(0).readable);
        assertEquals(DocumentFolder.MAX_BYTES, got.get(0).text.length());
    }

    @Test
    public void aCollectionThatIsAFileIsAnErrorNotAnEmptyList() throws IOException {
        write(new File(root(), "sketches"), "x".getBytes(StandardCharsets.UTF_8));
        DocumentFolder s = new DocumentFolder(root());
        try {
            s.list("sketches");
            fail();
        } catch (IOException e) {
            assertTrue(e.getMessage().contains("not a folder"));
        }
        try {
            s.put("sketches", "a1", "{}");
            fail();
        } catch (IOException e) {
            assertTrue(e.getMessage().contains("could not make the folder"));
        }
    }
}
